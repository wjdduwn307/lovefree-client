import * as THREE from 'three';
import '../core/util.js';   // waits for the fonts before anything draws text
import { makeLabel, roundRect } from '../core/helpers.js';
import { scene } from '../core/renderer.js';
import { G } from '../core/state.js';
import { decorate, makeCharacter } from '../world/characters.js';
import { TABLES } from '../world/floor1.js';
import { SEATS } from '../world/floor2.js';

/* ================= NPC population ================= */
const FREE_PEOPLE = [
  { name: '라떼한잔', lv: 3, emoji: '☕️', color: '#ffd6a5', hair: '#5a3a2a' }, { name: '창가덕후', lv: 7, emoji: '🌿', color: '#b5e8c8', hair: '#2f2a33' },
  { name: '새벽감성', lv: 1, emoji: '🌙', color: '#c9c3ff', hair: '#3a2a22' }, { name: '말랑해방', lv: 5, emoji: '🍡', color: '#ffc8dd', hair: '#6b4a3a' },
  { name: '책읽는중', lv: 9, emoji: '📚', color: '#a8d8ff', hair: '#2a2420' }, { name: '노을산책', lv: 2, emoji: '🌇', color: '#ffe08a', hair: '#4a3020' },
];
const LISTENERS = [
  { name: '다정한곰', lv: 3, color: '#8cc8f0', hair: '#4a3a2a', emoji: '🐻' },
  { name: '새벽고양이', lv: 12, color: '#b9a8ff', hair: '#2f2a33', emoji: '🐱' },
  { name: '토닥토닥', lv: 0, color: '#8fd8b2', hair: '#7a5236', emoji: '🌱' },
  { name: '말랑콩떡', lv: 6, color: '#ffd27a', hair: '#5b4636', emoji: '🍡' },
];
const PAIR_LISTENERS = [
  { name: '따뜻한우유', lv: 7, color: '#ffffff', hair: '#7a5236' },
  { name: '구름솜사탕', lv: 11, color: '#ffb3c6', hair: '#8a6aa8' },
  { name: '민트초코', lv: 2, color: '#8fd8b2', hair: '#2f2a33' },
];
const TALKER_COLORS = [['#cdbfff', '#4a3a2a'], ['#ffc9a8', '#2f2a33'], ['#bfe3f7', '#7a5236'], ['#ffd6e0', '#5b4636']];
const TALK_SCRIPTS = [
  { topic: '썸 타는 사람 연락이 줄었어요', intro: ['안녕하세요… 처음 와봐요.', '요즘 썸 타는 사람이 있는데 연락이 갑자기 뜸해졌어요. 제가 뭘 잘못한 걸까요?'],
    follow: ['사실 제가 먼저 연락하면 부담스러워할까 봐 계속 참고 있었어요.', '듣고 보니 혼자 너무 앞서 생각했던 것 같기도 해요.', '들어줘서 고마워요. 마음이 조금 가벼워졌어요 🥹'] },
  { topic: '헤어진 지 한 달, 아직 생각나요', intro: ['헤어진 지 한 달 됐는데 아직도 매일 생각나요.'],
    follow: ['친구들은 이제 그만 얘기하라고 해서 말할 데가 없었어요.', '그렇게 말해주니까 조금 위로가 돼요.', '오늘 여기 오길 잘했어요. 고마워요 💗'] },
  { topic: '연락 문제로 자주 싸워요', intro: ['애인이랑 연락 문제로 자주 싸워요.', '저는 하루에 몇 번은 연락했으면 좋겠는데, 상대는 그게 피곤하대요.'],
    follow: ['제가 너무 집착하는 건 아닐까 걱정돼요.', '생각해보니 서로 기준을 이야기해본 적은 없는 것 같아요.', '한번 솔직하게 얘기해볼게요. 고마워요!'] },
  { topic: '짝사랑, 고백해도 될까요?', intro: ['짝사랑하는 친구가 있는데 고백할지 고민이에요.'],
    follow: ['고백했다가 친구로도 못 지낼까 봐 무서워요.', '그 말 들으니까 용기가 조금 생기네요.', '들어줘서 정말 고마워요 ✨'] },
];
TALK_SCRIPTS.push({ topic: '설렘이 사라졌어요', intro: ['사귄 지 2년 됐는데 요즘 설렘이 하나도 없어요.'],
  follow: ['싸우는 것도 아닌데 같이 있어도 그냥 심심해요.', '생각해보니 새로운 걸 같이 해본 지 오래됐어요.', '얘기하다 보니 정리가 좀 되네요. 고마워요!'] });
const WAIT_TABLES = ['b0', 't1', 'b3'];
const PAIR_TABLES = ['b1', 't2'];
const GROUP_LISTENERS = [
  { name: '다독다독', lv: 5, color: '#bfe3f7', hair: '#4a2f3a', emoji: '🫶' },
  { name: '노을빛', lv: 8, color: '#ffc9a8', hair: '#2f2a33', emoji: '🌇' },
  { name: '꿀잠요정', lv: 13, color: '#d8cfff', hair: '#7a5236', emoji: '🌙' },
];
const GROUP_SHARE = ['저도 비슷한 적 있어요… 그때 혼자 엄청 끙끙 앓았어요.', '완전 제 얘기 같아요. 저만 그런 게 아니었구나 싶네요.', '그 마음 너무 알아요. 저는 그럴 때 일기를 써요.', '듣다 보니 저도 용기가 좀 나요.'];
export const GROUP_AGREE = ['맞아요, 저도 같은 생각이에요 🙂', '좋은 말씀이에요. 하나 덧붙이면, 너무 혼자 결론 내리지 않았으면 해요.', '천천히 얘기해도 괜찮아요. 다들 들을 준비 됐어요 😇'];
export const LISTENER_GREET = ['어서 오세요 😇 편하게 얘기해요.', '반가워요! 여기선 다 익명이니까 부담 갖지 마세요.'];
export let npcs = []; G.talkIdx = 1;
export const staticSeats = new Set();          // populate()가 처음부터 NPC를 앉힌 자리 (시뮬로 온 NPC 자리와 구분)
export const groups = {};

function clearNPCs() {
  for (const n of npcs) scene.remove(n.ch); npcs = [];
  for (const s of SEATS) s.occ = null;
  for (const k in groups) { if (groups[k].sign) scene.remove(groups[k].sign); delete groups[k]; }
}
export function seatChar(ch, seat) { ch.position.set(seat.x, seat.y ?? 0.45, seat.z); ch.rotation.y = seat.ry; ch.userData.seat = seat; }
export const talkerData = i => ({ type: 'talker', script: TALK_SCRIPTS[i % TALK_SCRIPTS.length] });
export const plainDecor = d => d.type === 'talker' ? { anon: true } : { name: d.name, level: d.lv, halo: true, wings: d.lv >= 10 };
export function makeMember(data, bubble) {
  if (bubble === 'THOUGHT') { const ch = makeMember(data); decorate(ch, { ...plainDecor(data), thought: true, topic: data.script && data.script.topic }); return ch; }
  const [c, h] = data.type === 'talker' ? TALKER_COLORS[(Math.random() * 4) | 0] : [data.color, data.hair];
  const ch = makeCharacter(c, h); decorate(ch, { ...plainDecor(data), bubble }); return ch;
}
export const memberName = m => m.data.type === 'talker' ? m.data.alias : `${m.data.name} Lv.${m.data.lv}`;
export const tableCenter = t => ({ x: t.seats.reduce((a, s) => a + s.x, 0) / t.seats.length, z: t.seats.reduce((a, s) => a + s.z, 0) / t.seats.length });
export const freeSeat = g => g.table.seats.find(s => !s.occ);
export const groupCount = g => g.members.length + (G.seated && G.seated.group === g ? 1 : 0);
function addMember(g, data) {                    // instant (already seated) member
  const seat = freeSeat(g); if (!seat) return;
  if (data.type === 'talker') data.alias = '해방이';
  const ch = makeMember(data); seatChar(ch, seat); seat.occ = 'npc';
  g.members.push({ data, seat, ch, introduced: false }); npcs.push({ ch, state: 'busy' });
}
export const groupTalker = g => g.members.find(m => m.data.type === 'talker');
export const groupListeners = g => g.members.filter(m => m.data.type === 'listener');
const meIn = g => !!(G.seated && G.seated.group === g);
// compact table sign: optional topic line on top, then two colored counts (해방이 x/1 · 들어줄 사람 y/3)
export const makeTopicPill = text => makeLabel(text, { bg: 'rgba(255,255,255,.95)', color: '#5a4552', size: 36, scale: 0.0058 });
function groupSignSprite(topic, t, l, full) {
  const g = new THREE.Group(), counts = countsSprite(t, l, full);
  g.add(counts);
  if (topic) { const tp = makeTopicPill(topic); tp.position.y = counts.scale.y / 2 + tp.scale.y / 2 + 0.06; g.add(tp); g.userData.topic = tp; }
  return g;
}
function countsSprite(t, l, full) { const topic = null;
  const size = 44, c = document.createElement('canvas'), ctx = c.getContext('2d');
  const font = `${size}px DungGeunMo, sans-serif`, tfont = `${size * 0.72}px DungGeunMo, sans-serif`;
  const pills = [[`${t}/1`, full ? '#e9e3e6' : '#efe9ff', full ? '#a8a0a5' : '#6a55c9'], [`${l}/3`, full ? '#e9e3e6' : '#fff1c2', full ? '#a8a0a5' : '#a07000']];
  ctx.font = font; const pw = pills.map(([txt]) => ctx.measureText(txt).width + size * 0.7), gap = size * 0.3;
  const rowW = pw[0] + pw[1] + gap, ph = size * 1.25;
  ctx.font = tfont; const tw = topic ? ctx.measureText(topic).width + size * 0.8 : 0, th = topic ? size * 1.05 : 0;
  c.width = Math.ceil(Math.max(rowW, tw) + 8); c.height = Math.ceil(ph + th + (topic ? size * 0.2 : 0) + 8);
  ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
  if (topic) {
    roundRect(ctx, (c.width - tw) / 2, 4, tw, th, th / 2); ctx.fillStyle = 'rgba(255,255,255,.93)'; ctx.fill();
    ctx.font = tfont; ctx.fillStyle = '#5a4552'; ctx.fillText(topic, c.width / 2, 4 + th / 2 + 2);
  }
  let x = (c.width - rowW) / 2; const y = c.height - 4 - ph;
  ctx.font = font;
  pills.forEach(([txt, bg, col], i) => {
    roundRect(ctx, x, y, pw[i], ph, ph / 2); ctx.fillStyle = bg; ctx.fill();
    ctx.fillStyle = col; ctx.fillText(txt, x + pw[i] / 2, y + ph / 2 + 2); x += pw[i] + gap;
  });
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sp.scale.set(c.width * 0.0055, c.height * 0.0055, 1); sp.renderOrder = 10; return sp;
}
export function updateGroupSign(g) {
  if (g.sign) scene.remove(g.sign);
  const n = groupCount(g), full = n >= 4;
  const hasTalker = !!groupTalker(g) || (meIn(g) && G.role === 'talk');
  const ls = groupListeners(g).length + (meIn(g) && G.role === 'listen' ? 1 : 0);
  const sp = groupSignSprite(g.topic, hasTalker ? 1 : 0, ls, full);
  const c = tableCenter(g.table); sp.position.set(c.x, 3.2, c.z); scene.add(sp); g.sign = sp;
}
export function populate(role) {
  clearNPCs();
  // 로그인(실제 대화) 중이면 1:1 자리(칸막이석·2인석)는 실제 사람만 — NPC를 앉히지 않음
  if (!G.live) WAIT_TABLES.forEach((tid, i) => {
    const t = TABLES[tid];
    const data = role === 'listen' ? talkerData(i) : { type: 'listener', ...LISTENERS[i] };
    const ch = makeMember(data, role === 'listen' ? 'THOUGHT' : '🙋 들어줄게요');
    seatChar(ch, t.seats[0]); t.seats[0].occ = 'npc'; t.seats[1].occ = 'target';
    npcs.push({ ch, table: t, seat: t.seats[1], state: 'waiting', data });
  });
  if (!G.live) PAIR_TABLES.forEach((tid, i) => {
    const t = TABLES[tid], L = PAIR_LISTENERS[i];
    const a = makeMember({ type: 'talker' }); seatChar(a, t.seats[0]);
    const b = makeMember({ type: 'listener', ...L }); seatChar(b, t.seats[1]);
    t.seats[0].occ = t.seats[1].occ = 'npc';
    npcs.push({ ch: a, state: 'busy' }, { ch: b, state: 'busy' });
  });
  // 4인석 = 최대 4명 단체방
  for (const tid of ['q0', 'q1', 'q2', 'q3']) groups[tid] = { id: tid, table: TABLES[tid], members: [], topic: null, aliasN: 0, sign: null };
  const q1 = groups.q1;     // 해방이 1 + 들어주는 사람 2 → 한 명만 더 오면 시작
  addMember(q1, talkerData(0)); addMember(q1, { type: 'listener', ...PAIR_LISTENERS[2] }); addMember(q1, { type: 'listener', ...GROUP_LISTENERS[0] });
  q1.topic = '썸이랑 연애 사이, 어떻게 구분해요?';
  if (role === 'listen') { addMember(groups.q2, talkerData(4)); groups.q2.topic = '권태기, 같이 극복해요'; }
  else {
    addMember(groups.q2, { type: 'listener', ...LISTENERS[3] });
    addMember(groups.q3, { type: 'listener', ...GROUP_LISTENERS[1] }); addMember(groups.q3, { type: 'listener', ...GROUP_LISTENERS[2] });
    addMember(groups.q3, { type: 'listener', name: '포근한밤', lv: 3, color: '#ffd6e0', hair: '#4a3a2a', emoji: '🌙' });
  }
  for (const g of Object.values(groups)) updateGroupSign(g);
  // 2층 소파석: each booth (2 + 2 around one table) is its own free-chat team
  const SOFA_FILL = { s1: [0, 3], s2: [1], s3: [0, 1, 2] };
  let fi = 0;
  for (const [tid, idxs] of Object.entries(SOFA_FILL)) for (const si of idxs) {
    const seat = TABLES[tid].seats[si], data = { type: 'listener', ...FREE_PEOPLE[fi % FREE_PEOPLE.length] };
    const ch = makeMember(data); seatChar(ch, seat); seat.occ = 'npc';
    if (fi % 3 !== 2) ch.userData.drinkIdx = fi % 6;                // 들고 있는 음료는 다른 사람에게도 보여요
    npcs.push({ ch, seat, state: 'busy', data, free: true }); fi++;
  }
  // 2층 창가 1인석: 혼자 쉬고 있는 해방이 한 명 (늘 있음 · 대화하지 않음 · 그 의자엔 못 앉음)
  const rs = TABLES.w0.seats[4], rch = makeCharacter('#cdbfff', '#4a3a2a');
  decorate(rch, { anon: true, bubble: '☕ 휴식 중' }); seatChar(rch, rs); rs.occ = 'npc'; rch.userData.drinkIdx = 0;
  npcs.push({ ch: rch, seat: rs, state: 'busy', data: { type: 'talker' } });
  staticSeats.clear(); for (const s of SEATS) if (s.occ === 'npc') staticSeats.add(s);
}

