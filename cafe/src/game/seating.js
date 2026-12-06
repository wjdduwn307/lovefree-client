import * as THREE from 'three';
import '../core/util.js';   // waits for the fonts before anything draws text
import { addMsg, chatEl, closeChat, liveIncoming, liveTyping, openChat, openLiveChat } from '../chat/chat.js';
import { free, inSofa, leaveFree } from '../chat/freeChat.js';
import { openGroupChat } from '../chat/groupChat.js';
import { levelOf, profile, save } from '../core/profile.js';
import { camera, scene } from '../core/renderer.js';
import { G } from '../core/state.js';
import { $, $$, PI } from '../core/util.js';
import { transition } from './flow.js';
import { keys, resetJoy } from './input.js';
import { lerpAngle } from './loop.js';
import { freeSeat, groupCount, groupListeners, groupTalker, groups, makeMember, memberName, npcs, plainDecor, seatChar, talkerData, updateGroupSign } from './npcs.js';
import { decoratePlayer, player } from './player.js';
import { counterAction, returnAction } from '../order/ordering.js';
import { esc, refreshMenu, refreshRoleChip } from '../ui/menuScreen.js';
import { closeModal, openModal, toast } from '../ui/modals.js';
import { decorate } from '../world/characters.js';
import { TABLES } from '../world/floor1.js';
import { SEATS, approachOf, oppositeOf } from '../world/floor2.js';
import { REASONS, isLiveSeat, net, partnerLabel, refreshBoard, remotes } from '../net/live.js';

/* ---------- prompt / sitting ---------- */
const promptEl = $('#prompt'), promptTitle = $('#promptTitle'), promptBtn = $('#promptBtn'), promptSub = $('#promptSub');
const WHERE = { booth: '칸막이석', two: '2인석', four: '4인석' };
const keyHint = verb => matchMedia('(pointer:coarse)').matches ? `버튼을 눌러 ${verb}` : `E 키 또는 버튼으로 ${verb}`;
export const reach = s => s.table.reach ?? (s.table.kind === 'booth' ? 1.45 : 0.95);   // must walk right up to the seat (booth benches keep you ~1.2m away)
let promptKey = '', prompt = null;
function findPrompt() {
  if (G.screen !== 'cafe' || G.seated || G.transitioning) return null;
  const p = player.position;
  for (const n of npcs) if (n.state === 'waiting' && Math.hypot(p.x - n.seat.x, p.z - n.seat.z) < reach(n.seat) + 0.1) return { type: 'npc', n };
  for (const e of remotes.values()) {                // 실제 사람이 맞은편에서 기다리는 중
    const o = oppositeOf(e.seat);
    if (e.row.busy || o.occ || Math.hypot(p.x - o.x, p.z - o.z) >= reach(o) + 0.1) continue;
    return { type: 'remote', e, seat: o, blocked: e.row.role === G.role };
  }
  let best = null, bd = Infinity;
  for (const s of SEATS) { if (s.occ) continue; const d = Math.hypot(p.x - s.x, p.z - s.z); if (d < reach(s) && d < bd) { bd = d; best = s; } }
  if (!best) {
    for (const t of Object.values(TABLES)) {
      const full = t.seats.every(x => x.occ === 'npc' || x.occ === 'reserved' || x.occ === 'remote');
      if (full && t.seats.some(x => Math.hypot(p.x - x.x, p.z - x.z) < reach(x) + 0.25)) return { type: 'busy', table: t, blocked: true };
    }
    return null;
  }
  return best.table.kind === 'four' ? { type: 'group', seat: best, g: groups[best.table.id] } : { type: 'seat', seat: best };
}
export function updatePrompt() {
  const pr = findPrompt();
  const key = !pr ? '' : pr.type === 'busy' ? 'b' + pr.table.id : pr.type === 'npc' ? 'n' + npcs.indexOf(pr.n) : pr.type === 'remote' ? 'r' + SEATS.indexOf(pr.seat) + pr.e.sig + G.role : 's' + SEATS.indexOf(pr.seat) + G.role + (pr.g ? groupCount(pr.g) + (pr.g.topic || '') : '');
  if (key === promptKey) return;
  promptKey = key; prompt = pr;
  if (!pr) { promptEl.classList.remove('show'); return; }
  promptBtn.disabled = false;
  promptEl.classList.toggle('busy', pr.type === 'busy');
  if (pr.type === 'busy') { promptEl.classList.remove('bare'); promptTitle.textContent = '대화 중이에요'; promptSub.textContent = ''; promptEl.classList.add('show'); return; }
  const talk = G.role === 'talk';
  if (pr.type === 'remote') {
    const r = pr.e.row;
    if (pr.blocked) {
      promptTitle.textContent = talk ? '💭 고민을 말하려는 해방이가 앉아 있어요' : `🙋 ${r.nickname} Lv.${r.level} 님도 들어줄 사람이에요`;
      promptBtn.textContent = '🔒 같은 역할끼리는 마주 앉을 수 없어요';
      promptSub.textContent = '고민 말하는 해방이와 들어주는 사람이 짝이 돼요';
    } else {
      promptTitle.innerHTML = r.role === 'talk'
        ? `<span style="color:#6a55c9">해방이</span>가 들어줄 사람을 기다려요` + (r.title ? `<br><span style="font-size:13px;color:#8a5a00">💭 ${esc(r.title)}</span>` : '')
        : `${esc(r.nickname)} <span class="lv">Lv.${r.level}</span> 님이<br>들어줄 준비가 됐어요`;
      promptBtn.textContent = '💬 맞은편에 앉아 바로 대화하기';
      promptSub.textContent = `${WHERE[pr.seat.table.kind]} · 실제 사람과 대화 · ${keyHint('앉아요')}`;
    }
  } else if (pr.type === 'npc') {
    const n = pr.n;
    promptTitle.innerHTML = n.data.type === 'talker'
      ? `<span style="color:#6a55c9">해방이</span>가 들어줄 사람을 기다려요`
      : `${esc(n.data.name)} <span class="lv">Lv.${n.data.lv}</span> 님이<br>들어줄 준비가 됐어요`;
    promptBtn.textContent = '💬 맞은편에 앉아 바로 대화하기';
    promptSub.textContent = `${WHERE[n.table.kind]} · ${keyHint('앉아요')}`;
  } else if (pr.type === 'group') {
    const g = pr.g, n = groupCount(g), tk = groupTalker(g), ls = groupListeners(g).length;
    const topic = `<br><span style="font-size:13px;color:#8a5a00">💭 ${esc(g.topic || '주제 자유')}</span>`;
    const last = n === 3;                      // my seat makes 4 → chat starts right away
    const startNote = last ? '내가 앉으면 4명이 모여 바로 시작돼요 · ' : `4명이 모이면 시작돼요 (지금 ${n}/4) · `;
    const ready = last && (talk ? !tk : !!tk);      // one more seat and the chat starts
    pr.ready = ready;
    if (!talk && !tk && ls >= 3) {
      pr.blocked = true;
      promptTitle.textContent = `👥 ${n}/4 · 들어줄 사람이 다 모였어요`;
      promptBtn.textContent = '🔒 해방이 자리만 남았어요';
      promptSub.textContent = '4인석은 해방이 1명 + 들어주는 사람 3명이에요';
    } else if (ready) {
      promptTitle.innerHTML = talk ? '🙋 들어줄 사람 3명이 준비됐어요' : `<span style="color:#6a55c9">해방이</span>가 들어줄 사람을 기다려요`;
      promptBtn.textContent = '💬 맞은편에 앉아 바로 대화하기';
      promptSub.textContent = `4인석 · ${keyHint('앉아요')}`;
    } else if (talk && tk) {
      pr.blocked = true;
      promptTitle.innerHTML = `👥 ${n}/4 · 이미 해방이가 고민을 말하는 중`;
      promptBtn.textContent = '🔒 고민 말하는 사람은 1명만 앉을 수 있어요';
      promptSub.textContent = '4인석은 해방이 1명 + 들어주는 사람 3명이에요';
    } else if (talk) {
      promptTitle.textContent = ls ? `🙋 들어줄 사람 ${ls}명이 기다리고 있어요` : '👥 빈 4인석 · 단체 상담';
      promptBtn.textContent = last ? '💬 앉아서 바로 고민 말하기' : '💭 앉아서 고민 말하기';
      promptSub.textContent = (last ? '' : '고민 제목을 적고 기다려요 · ') + startNote + keyHint('앉아요');
    } else if (tk) {
      promptTitle.innerHTML = `👥 단체 상담 모집 ${n}/4` + topic;
      promptBtn.textContent = '🙋 같이 들어주기';
      promptSub.textContent = startNote + keyHint('앉아요');
    } else {
      promptTitle.textContent = ls ? `🙋 들어줄 사람 ${ls}명 대기 중` : '👥 빈 4인석 · 단체 상담';
      promptBtn.textContent = '🙋 앉아서 기다리기';
      promptSub.textContent = startNote + keyHint('앉아요');
    }
  } else {
    promptTitle.textContent = `${WHERE[pr.seat.table.kind]} 빈자리`;
    promptBtn.textContent = talk ? '💭 앉아서 고민 말하기' : '🙋 앉아서 기다리기';
    promptSub.textContent = (talk ? '고민 제목을 적고 기다려요 · ' : '고민 말할 해방이가 오면 대화가 시작돼요 · ') + keyHint('앉아요');
  }
  promptBtn.disabled = !!pr.blocked;
  const bare = pr.type === 'seat' || (pr.type === 'group' && !pr.blocked && !pr.ready);   // 빈자리: just the button
  promptEl.classList.toggle('bare', bare);
  if (bare) { promptTitle.textContent = ''; promptSub.textContent = ''; promptBtn.textContent = matchMedia('(pointer:coarse)').matches ? '앉기' : 'E 앉기'; }
  promptEl.classList.add('show');
}
export function interact() {
  if (G.transitioning || G.screen !== 'cafe') return;
  if (G.seated) { if (!G.seated.casual && G.seated.mode === 'wait') standUp(); return; }
  if (returnAction() || counterAction()) return;
  if (!prompt || prompt.blocked) return;
  if (prompt.type === 'npc') sit(prompt.n);
  else if (prompt.type === 'remote') sitRemote(prompt);
  else if (prompt.type === 'group') sitGroup(prompt.seat, prompt.g);
  else sitEmpty(prompt.seat);
}
promptBtn.addEventListener('click', interact);
$('#standMobile').addEventListener('click', () => { if (!G.transitioning && !sliding) standCasual(); });
$('#standBtn').addEventListener('click', () => { if (!G.seated) return; (G.seated.mode === 'wait' || G.seated.mode === 'title') ? standUp() : finishSession(); });

export const CHATTING = ['npc', 'chat', 'group', 'live'];
export function setSeatHud() {
  const m = G.seated && G.seated.mode, chatting = CHATTING.includes(m), dots = '<span class="dots"></span>';
  $('#chatToggle').classList.toggle('hidden', !chatting);
  $('#standBtn').textContent = m === 'group' ? '👥 단체방 나가기' : chatting ? '🪑 일어나기' : '🪑 일어나기 (E)';
  let st = '';
  if (m === 'wait') {
    if (G.seated.group) st = `👥 ${groupCount(G.seated.group)}/4 · 4명이 모이면 시작돼요${dots}` + (G.seated.title ? ` · 💭 <b>${esc(G.seated.title)}</b>` : '');
    else st = G.role === 'talk' ? `💭 <b>${esc(G.seated.title)}</b> · 들어줄 사람을 기다리는 중${dots}` : `🙋 고민 말할 해방이를 기다리는 중${dots}`;
  } else if (m === 'group') st = `👥 단체 상담 ${groupCount(G.seated.group)}/4`;
  $('#seatStatus').innerHTML = st;
}
function faceAway(s) { const a = approachOf(s); player.position.set(a.x, 0, a.z); player.rotation.y = Math.atan2(a.x - s.x, a.z - s.z); }
function enterSeat(s, extra) {
  s.occ = 'me'; G.seated = { seat: s, table: s.table, data: null, ...extra };
  seatChar(player, s); document.body.classList.add('seated'); setSeatHud();
}

// 1) someone is already waiting across → chat right away
function sit(n) {
  transition(() => {
    G.seated = n; n.mode = 'npc'; n.state = 'chatting';
    seatChar(player, n.seat);
    decorate(n.ch, plainDecor(n.data));
    document.body.classList.add('seated'); setSeatHud();
    openChat(n);
  });
}
// 1-b) 실제 사람이 맞은편에서 기다리는 중 → 앉자마자 대화 시작
let claiming = false;
async function sitRemote(pr) {
  if (claiming) return;
  claiming = true;
  const s = pr.seat, row = pr.e.row;
  let res;
  try { res = await net.claimSeat(s.table.id, s.idx, G.role, null); }
  catch (e) { toast('자리에 앉지 못했어요. 잠시 후 다시 시도해 주세요'); return; }
  finally { claiming = false; }
  if (!res.ok) { toast(REASONS[res.reason] || '자리에 앉지 못했어요'); refreshBoard(); return; }
  await transition(() => {
    enterSeat(s, { live: true, mode: res.room_status === 'active' ? 'live' : 'wait', partner: partnerLabel(row), topic: row.title });
    if (G.seated.mode === 'live') openLiveChat(G.seated);
  });
  if (G.seated?.mode === 'wait') toast('🙋 상대를 기다리는 중이에요');
  refreshBoard();
}
// 실제 대화방에서 온 알림 (net/live.js의 net.on)
function liveRoomEvent({ status, topic }) {
  const st = G.seated; if (!st?.live) return;
  if (topic) st.topic = topic;
  if (status === 'active' && st.mode === 'wait') startLiveChat();
  else if (status === 'closed' && st.mode === 'live' && !st.ended) {
    st.ended = true; addMsg('상대가 대화를 마쳤어요 · 아래 버튼으로 마무리해 주세요', 'sys');
  }
}
function liveMemberEvent({ name, role, left }) {
  const st = G.seated; if (!st?.live) return;
  const mine = G.role === 'talk' ? 'talker' : 'listener';
  if (role === mine) return;
  if (left) return;
  st.partner = role === 'talker' ? '해방이' : name.replace(/ Lv\.(\d+)$/, ' · Lv.$1');
  // 서버는 '대화 시작' 알림을 '상대 입장' 알림보다 먼저 보냄 → 이미 열린 대화창 제목도 바꿈
  if (st.mode === 'live' && G.role === 'talk') $('#chatTitle').textContent = st.partner;
}
function startLiveChat() {
  const st = G.seated;
  closeModal('#titleModal'); G.waitToken++;
  toChatSeat(); st.mode = 'live'; decoratePlayer(); setSeatHud();
  toast(G.role === 'talk' ? '🙋 들어줄 사람이 맞은편에 앉았어요' : '💭 해방이가 맞은편에 앉았어요');
  openLiveChat(st);
}
export function setupLive() {
  if (!net) return;
  net.on.room = liveRoomEvent; net.on.member = liveMemberEvent;
  net.on.message = liveIncoming; net.on.typing = liveTyping;
}
// 빈 1:1 자리에 앉아 실제 상대를 기다림 (서버에 자리 잡기)
async function claimWaiting(title) {
  const st = G.seated, s = st.seat;
  st.live = true;
  let res;
  try { res = await net.claimSeat(s.table.id, s.idx, G.role, title); }
  catch (e) { res = { ok: false }; }
  if (G.seated !== st) { if (res.ok) net.leaveSeat().then(refreshBoard); return; }   // 그새 일어남
  if (!res.ok) { toast(REASONS[res.reason] || '자리에 앉지 못했어요. 잠시 후 다시 시도해 주세요'); st.live = false; standCasual(); refreshBoard(); return; }
  if (res.room_status === 'active') startLiveChat();
  else simFallback(st);
  refreshBoard();
}
// 발표용 시뮬: 실제 상대가 SIM_FALLBACK_MS 안에 안 오면 서버 자리를 비우고 NPC가 대신 와서 앉음
// 발표가 끝나면 SIM_FALLBACK을 false로 바꾸면 실제 사람만 기다리던 원래 동작으로 돌아감
const SIM_FALLBACK = true, SIM_FALLBACK_MS = 10000;
function simFallback(st) {
  if (!SIM_FALLBACK) return;
  const tok = G.waitToken;
  setTimeout(async () => {
    if (tok !== G.waitToken || G.seated !== st || st.mode !== 'wait' || !st.live) return;   // 그새 일어났거나 실제 대화가 시작됨
    const opp = oppositeOf(st.seat).occ;                                               // 'reserved' = 내가 기다리는 맞은편(빈자리)
    if (opp && opp !== 'reserved') return simFallback(st);                             // 맞은편에 누가 보이면 조금 더 기다림
    st.live = false;                                   // 지금부터 오는 실제 대화방 알림은 무시 (liveRoomEvent가 st.live를 봄)
    try { await net.leaveSeat(); } catch (e) {}
    refreshBoard();
    if (tok !== G.waitToken || G.seated !== st || st.mode !== 'wait') return;
    oneOnOneArrival(true);
  }, SIM_FALLBACK_MS);
}
// 시뮬로 온 NPC는 대화가 끝나면 잠시 뒤 사라짐 → 그 자리는 다시 실제 사람이 앉을 수 있는 빈자리
export function dismissSim(entry) {
  if (!entry?.sim || entry.gone) return; entry.gone = true;
  setTimeout(() => {
    scene.remove(entry.ch); const i = npcs.indexOf(entry); if (i >= 0) npcs.splice(i, 1);
    if (entry.seat.occ === 'npc') entry.seat.occ = null;
    refreshBoard();
  }, 1500);
}
const leaveLive = () => net.leaveSeat().then(refreshBoard, refreshBoard);

// 2) empty 1:1 seat → talker writes a title and waits / listener waits
// every seat: sit down casually (free camera) while waiting; the fixed chat view starts only when the chat does
export function sitSolo(s) {                       // 2층 seats: just sit, nothing else
  s.occ = 'me'; G.seated = { seat: s, table: s.table, data: null, mode: 'rest', casual: true, solo: true };
  for (const k in keys) keys[k] = false; resetJoy(); document.body.classList.add('casual');
  slideTo(s.x, s.y ?? 0.45, s.z, s.ry, 0.3, () => { const k = s.table.kind;
    if ((k === 'bar' || k === 'massage') && G.seated && G.seated.seat === s) {
      const m = k === 'massage';
      $('#rxIco').textContent = m ? '💆' : '☕️';
      $('#rxTitle').textContent = m ? '안마를 받으시겠어요?' : '휴식을 즐기실래요?';
      $('#rxSub').textContent = m ? '편하게 기대서 시원하게 풀어요' : '창밖을 바라보며 잠시 쉬어요';
      openModal('#relaxModal');
    } });
}
// 소파석: A / D slides to the seat on the character's own left / right on the same sofa
export function seatShift(code) {
  if (G.screen !== 'cafe' || !G.seated || !G.seated.solo || G.seated.table.kind !== 'sofa' || sliding || G.transitioning) return false;
  const dir = code === 'KeyD' || code === 'ArrowRight' ? 1 : code === 'KeyA' || code === 'ArrowLeft' ? -1 : 0;
  if (!dir) return false;
  const s = G.seated.seat, rx = -Math.cos(s.ry), rz = Math.sin(s.ry);          // character's right
  const next = s.table.seats.filter(o => o !== s && !o.occ && Math.abs(o.x - s.x) < 0.2 && ((o.x - s.x) * rx + (o.z - s.z) * rz) * dir > 0)
    .sort((a, b) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z))[0];
  if (!next) return true;
  s.occ = null; next.occ = 'me'; G.seated.seat = next;
  // spin once around the vertical axis while hopping over to the next seat
  const from = player.position.clone(), ty = next.y ?? 0.45;
  sliding = true; player.userData.rolling = true; player.rotation.y = next.ry;
  tweens.push({ t: 0, dur: 0.55, update: k => {
    const e = k * k * (3 - 2 * k);
    player.position.set(from.x + (next.x - from.x) * e, from.y + (ty - from.y) * e + Math.sin(k * PI) * 0.55, from.z + (next.z - from.z) * e);
    player.rotation.y = next.ry - dir * PI * 2 * e;
  }, done: () => { player.rotation.y = next.ry; player.position.y = ty; sliding = false; player.userData.rolling = false; } });
  return true;
}
// mobile ◀ ▶: move to the free seat on the SCREEN's left / right (whatever way the camera faces)
// With the camera almost square to the sofa the dot product hovers around 0 and would flip every frame
// (the buttons flickered on mobile), so the left/right mapping only changes once it is clearly the other way.
let shiftFlip = { seat: null, flip: false };
function shiftCode(screenDir) {
  const s = G.seated.seat, rx = -Math.cos(s.ry), rz = Math.sin(s.ry), c = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
  const d = rx * c.x + rz * c.z;
  if (shiftFlip.seat !== s) shiftFlip = { seat: s, flip: d < 0 };
  else if (d < -0.3) shiftFlip.flip = true;
  else if (d > 0.3) shiftFlip.flip = false;
  return (shiftFlip.flip ? -screenDir : screenDir) > 0 ? 'KeyD' : 'KeyA';
}
function canShift(code) {
  const s = G.seated.seat, rx = -Math.cos(s.ry), rz = Math.sin(s.ry), dir = code === 'KeyD' ? 1 : -1;
  return s.table.seats.some(o => o !== s && !o.occ && Math.abs(o.x - s.x) < 0.2 && ((o.x - s.x) * rx + (o.z - s.z) * rz) * dir > 0);
}
$('#shiftL').addEventListener('click', () => { if (inSofa()) seatShift(shiftCode(-1)); });
$('#shiftR').addEventListener('click', () => { if (inSofa()) seatShift(shiftCode(1)); });
export function shiftTick() {
  const on = inSofa() && !chatEl.classList.contains('show');
  document.body.classList.toggle('sofa', on);
  if (on) { $('#shiftL').classList.toggle('off', !canShift(shiftCode(-1))); $('#shiftR').classList.toggle('off', !canShift(shiftCode(1))); }
}
export function startRelax() {
  closeModal('#relaxModal');
  if (!G.seated || !G.seated.solo) return;
  G.seated.massage = G.seated.table.kind === 'massage'; G.seated.relax = !G.seated.massage;   // massage keeps the free camera
  for (const k in keys) keys[k] = false;
  toast(G.seated.massage ? '💆 시원하게 안마 받는 중...' : '☕️ 창밖을 바라보며 쉬는 중이에요');
}
$('#rxYes').addEventListener('click', startRelax);
$('#rxNo').addEventListener('click', () => closeModal('#relaxModal'));
function sitEmpty(s) {
  if (s.table.f2) return sitSolo(s);
  sitCasual(s, { mode: G.role === 'talk' ? 'title' : 'wait' });
  if (G.role === 'talk') askTitle(false); else startWaiting(null);
}
// listener waiting for a talker: just sit down like any customer — free camera, no HUD; moving gets you up again
export let sliding = false;
function slideTo(x, y, z, ry, dur, done) {
  const from = player.position.clone(), r0 = player.rotation.y; sliding = true;
  tweens.push({ t: 0, dur, update: k => { const e = k * k * (3 - 2 * k); player.position.set(from.x + (x - from.x) * e, from.y + (y - from.y) * e, from.z + (z - from.z) * e); player.rotation.y = lerpAngle(r0, ry, e); },
    done: () => { sliding = false; done && done(); } });
}
function sitCasual(s, extra = {}) {
  s.occ = 'me'; if (!extra.group) oppositeOf(s).occ = 'reserved';
  G.seated = { seat: s, table: s.table, data: null, mode: 'wait', casual: true, ...extra };
  for (const k in keys) keys[k] = false; resetJoy();
  document.body.classList.add('casual');
  slideTo(s.x, 0.45, s.z, s.ry, 0.3);
  if (extra.group) updateGroupSign(extra.group);
}
function toChatSeat() {          // casual wait → the chat begins: lock into the seated chat view
  if (!G.seated || !G.seated.casual) return;
  G.seated.casual = false; for (const k in keys) keys[k] = false; resetJoy();
  document.body.classList.remove('casual'); document.body.classList.add('seated');
}
export function standCasual() {
  if (!G.seated || !G.seated.casual) return;
  const st = G.seated, s = st.seat;
  if (st.live) leaveLive();
  if (st.mode === 'chat') dismissSim(st.partner);
  G.waitToken++; closeModal('#titleModal'); closeModal('#relaxModal');
  if (!st.group && !st.solo) { const o = oppositeOf(s); if (o.occ === 'reserved') o.occ = null; }
  s.occ = null; G.seated = null; document.body.classList.remove('casual');
  if (st.group) { if (G.role === 'talk') st.group.topic = null; updateGroupSign(st.group); }
  setSeatHud(); decoratePlayer();
  const a = approachOf(s), from = player.position.clone(), r0 = player.rotation.y, r1 = Math.atan2(a.x - s.x, a.z - s.z);
  sliding = true;
  tweens.push({ t: 0, dur: 0.5, update: k => {           // jump: up out of the seat, land beside it
    const e = k * k * (3 - 2 * k);
    player.position.set(from.x + (a.x - from.x) * e, from.y * (1 - k) + Math.sin(k * PI) * 0.95, from.z + (a.z - from.z) * e);
    player.rotation.y = lerpAngle(r0, r1, Math.min(1, k * 2));
  }, done: () => { player.position.y = 0; sliding = false; } });
}
// 3) 4인석 → group chat (join now, or open an empty one and wait)
// chat starts as soon as there is 1 talker + at least 1 listener (no need to fill all 4)
// 4인석: the chat starts only once 1 talker + 3 listeners are all seated
async function sitGroup(s, g) {
  const full = groupCount(g) + 1 >= 4;
  if (!full) {
    sitCasual(s, { mode: G.role === 'talk' ? 'title' : 'wait', group: g });
    if (G.role === 'talk') askTitle(true); else startWaiting(null);
    return;
  }
  await transition(() => {
    enterSeat(s, { mode: 'group', group: g });
    updateGroupSign(g); openGroupChat(g);
  });
}
function askTitle(isGroup) {
  $('#titleModal h2').textContent = isGroup ? '단체방 고민 주제' : '어떤 고민인가요?';
  $('#titleModal .sub').textContent = isGroup
    ? '주제는 테이블 위 안내판과 내 말풍선에 보여요. 들어줄 사람 3명이 모두 모이면 단체 채팅이 시작돼요.'
    : '제목은 기다리는 동안 머리 위 말풍선에 보여요. 들어줄 사람이 보고 맞은편에 앉아요.';
  $('#tTitle').value = ''; openModal('#titleModal'); setTimeout(() => $('#tTitle').focus(), 60);
}
$('#titleModal').addEventListener('click', e => {
  if ((e.target === $('#titleModal') || e.target.hasAttribute('data-close')) && G.seated && G.seated.mode === 'title') setTimeout(() => G.seated && (G.seated.casual ? standCasual() : standUp()), 0);
});
$$('#tChips button').forEach(b => b.addEventListener('click', () => { $('#tTitle').value = b.textContent.slice(0, 18); $('#tTitle').focus(); }));
$('#tWait').addEventListener('click', () => {
  const t = $('#tTitle').value.trim();
  if (!t) { toast('고민 제목을 적어주세요'); $('#tTitle').focus(); return; }
  startWaiting(t);
});
$('#tTitle').addEventListener('keydown', e => { if (e.key === 'Enter') $('#tWait').click(); });

function startWaiting(title) {
  closeModal('#titleModal'); $('#tTitle').blur();
  if (!G.seated || (G.seated.mode !== 'title' && G.seated.mode !== 'wait')) return;
  G.seated.mode = 'wait'; G.seated.title = title;
  if (G.seated.group) { G.seated.group.topic = title; updateGroupSign(G.seated.group); }
  if (G.seated.group) decoratePlayer(); else if (G.role === 'talk') decoratePlayer(undefined, title); else decoratePlayer('🙋 들어줄게요');
  // 1) waiting notice at the top
  toast(G.seated.group ? '👥 4명이 모이면 대화가 시작돼요' : G.role === 'talk' ? '💭 들어줄 사람이 올 때까지 기다려요' : '🙋 고민 있는 해방이가 올 때까지 기다려요', 3200);
  setSeatHud();
  const tok = ++G.waitToken;
  if (!G.seated.group && isLiveSeat(G.seated.seat)) { claimWaiting(title); return; }   // 실제 사람을 기다림 (NPC가 오지 않음)
  setTimeout(() => {
    if (tok !== G.waitToken || !G.seated || G.seated.mode !== 'wait') return;
    G.seated.group ? groupArrival() : oneOnOneArrival();
  }, G.seated.group ? 3000 + Math.random() * 2000 : 5000 + Math.random() * 3000);
}

const ARRIVALS = [
  { name: '포근한담요', lv: 4, color: '#f6a07a', hair: '#4a2f3a', emoji: '🧸' },
  { name: '별빛토끼', lv: 10, color: '#ffffff', hair: '#8a6aa8', emoji: '🐰' },
  { name: '한입쿠키', lv: 1, color: '#ffd27a', hair: '#7a5236', emoji: '🍪' },
];
let arrivalIdx = 0, groupArrIdx = 0;
export const tweens = [];
function walkIn(seat, ch, done) {
  const from = approachOf(seat);
  ch.position.set(from.x, 0, from.z); ch.rotation.y = Math.atan2(seat.x - from.x, seat.z - from.z); ch.scale.setScalar(0.01);
  tweens.push({
    t: 0, dur: 1.8, done,
    update: k => {
      ch.scale.setScalar(Math.max(0.01, Math.min(1, k / 0.22)));
      const m = Math.max(0, (k - 0.4) / 0.6), e = m * m * (3 - 2 * m);
      ch.position.set(from.x + (seat.x - from.x) * e, 0.45 * e, from.z + (seat.z - from.z) * e);
      if (m > 0.85) ch.rotation.y = seat.ry;
    }
  });
}
const nextListener = () => ({ type: 'listener', ...ARRIVALS[arrivalIdx++ % ARRIVALS.length] });
function oneOnOneArrival(sim = false) {
  const seat = oppositeOf(G.seated.seat);
  const data = G.role === 'talk' ? nextListener() : talkerData(G.talkIdx++);
  const ch = makeMember(data, data.type === 'listener' ? '🙋 제가 들을게요' : 'THOUGHT');
  const entry = { ch, table: seat.table, seat, state: 'arriving', data, sim }; npcs.push(entry);
  const tok = G.waitToken;
  walkIn(seat, ch, () => {
    seat.occ = 'npc';
    if (tok !== G.waitToken || !G.seated || G.seated.mode !== 'wait') { entry.state = 'done'; decorate(ch, { ...plainDecor(data), bubble: '🍀 다음에 만나요' }); dismissSim(entry); return; }
    entry.state = 'chatting';
    toChatSeat();
    Object.assign(G.seated, { mode: 'chat', data, ch, partner: entry });
    decorate(ch, plainDecor(data)); decoratePlayer(); setSeatHud();
    toast(data.type === 'listener' ? `🙋 ${data.name} Lv.${data.lv} 님이 맞은편에 앉았어요` : '💭 해방이가 맞은편에 앉았어요');
    openChat(G.seated);
  });
}
function groupArrival() {
  if (!G.seated || !G.seated.group) return;
  const g = G.seated.group, seat = freeSeat(g); if (!seat) return;
  seat.occ = 'reserved';
  const needTalker = G.role === 'listen' && !groupTalker(g) && Math.random() < 0.5 + 0.25 * g.members.length;   // exactly one talker per table
  const mustTalker = G.role === 'listen' && !groupTalker(g) && groupCount(g) === 3;
  const data = (needTalker || mustTalker) ? talkerData(G.talkIdx++) : nextListener();
  if (data.type === 'talker') data.alias = '해방이';
  const ch = makeMember(data); npcs.push({ ch, state: 'busy' });
  const tok = G.waitToken;
  walkIn(seat, ch, () => {
    seat.occ = 'npc';
    const m = { data, seat, ch, introduced: false }; g.members.push(m); updateGroupSign(g);
    if (tok !== G.waitToken || !G.seated || G.seated.group !== g || G.seated.mode !== 'wait') return;
    const n = groupCount(g);
    setSeatHud();
    if (n >= 4) {
      toChatSeat(); G.seated.mode = 'group'; decoratePlayer(); setSeatHud();
      toast('👥 4명이 다 모였어요 · 단체 채팅 시작!');
      openGroupChat(g);
    } else {
      toast(data.type === 'talker' ? `💭 해방이가 앉았어요 · ${n}/4` : `🙋 ${memberName(m)}님이 앉았어요 · ${n}/4`);
      scheduleGroupArrival();
    }
  });
}
function scheduleGroupArrival() {
  const tok = G.waitToken;
  setTimeout(() => {
    if (tok === G.waitToken && G.seated && G.seated.mode === 'wait' && G.seated.group && freeSeat(G.seated.group)) groupArrival();
  }, 3500 + Math.random() * 2500);
}

function standUp() {
  if (!G.seated || G.transitioning) return;
  const st = G.seated, s = st.seat;
  if (st.live) leaveLive();
  transition(() => {
    G.waitToken++; closeModal('#titleModal');
    if (!st.group) { const o = oppositeOf(s); if (o.occ === 'reserved') o.occ = null; }
    s.occ = null; G.seated = null;
    if (st.group) { if (G.role === 'talk') st.group.topic = null; updateGroupSign(st.group); }
    document.body.classList.remove('seated'); setSeatHud();
    faceAway(s); decoratePlayer();
  });
}
export async function finishSession() {
  if (!G.seated || G.transitioning) return;
  if (G.seated.mode === 'wait' || G.seated.mode === 'title') return standUp();
  const n = G.seated, valid = G.role === 'listen' && G.myReplies >= 2;
  if (n.live) return finishLive(n);
  await transition(() => {
    closeChat(); G.waitToken++; G.seated = null; document.body.classList.remove('seated'); setSeatHud();
    if (n.mode !== 'npc') n.seat.occ = null;
    faceAway(n.seat);
    if (n.mode === 'group') { if (G.role === 'talk') n.group.topic = null; updateGroupSign(n.group); }
    else {
      const partner = n.mode === 'chat' ? n.partner : n;
      partner.state = 'done';
      decorate(partner.ch, { ...plainDecor(partner.data), bubble: undefined });
      dismissSim(partner);
    }
    decoratePlayer();
  });
  if (G.role === 'listen' && net) { toast('연습 대화는 들어준 횟수에 반영되지 않아요'); return; }
  if (G.role === 'listen') {
    if (valid) {
      const before = levelOf(profile.count); profile.count++; save();
      const after = levelOf(profile.count);
      decoratePlayer(); refreshRoleChip(); refreshMenu();
      if (after > before) toast(after === 10 ? '🎉 Lv.10 달성! 천사 날개가 생겼어요 🪽' : `🎉 레벨 업! Lv.${after}`, 3200);
      else toast(`💗 고민을 들어줬어요 · Lv.${after + 1}까지 ${5 - profile.count % 5}회`);
    } else toast('답장을 2번 이상 해야 들어준 횟수에 반영돼요');
  }
}
async function finishLive(n) {
  const before = profile.count;
  await transition(() => {
    closeChat(); G.waitToken++; G.seated = null; document.body.classList.remove('seated'); setSeatHud();
    n.seat.occ = null; faceAway(n.seat); decoratePlayer();
  });
  const count = await net.finishSession();
  refreshBoard();
  if (G.role !== 'listen') { toast('💗 이야기 나눠줘서 고마워요'); return; }
  if (typeof count === 'number' && count > before) {
    profile.count = count; save();
    const lb = levelOf(before), la = levelOf(count);
    decoratePlayer(); refreshRoleChip(); refreshMenu();
    if (la > lb) toast(la === 10 ? '🎉 Lv.10 달성! 천사 날개가 생겼어요 🪽' : `🎉 레벨 업! Lv.${la}`, 3200);
    else toast(`💗 고민을 들어줬어요 · Lv.${la + 1}까지 ${5 - count % 5}회`);
  } else if (count === null) toast('기록하지 못했어요. 잠시 후 다시 확인해 주세요');
  else toast('답장을 2번 이상 해야 들어준 횟수에 반영돼요');
}
$('#endBtn').addEventListener('click', () => free.joined ? leaveFree() : finishSession());

