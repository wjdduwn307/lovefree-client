// 같은 층에 있는 실제 사람들이 돌아다니는 모습 (층 채널 presence + 'mv' 이동 broadcast, net/cafeNet.js)
//
//  - 카페 화면에 있는 동안 지금 층의 채널(cafe:f1 / cafe:f2)에 들어가 있음. 메뉴 화면으로 나가면 채널에서 나감
//  - 내 위치는 움직일 때만 초당 5회 보내고, 받은 쪽은 부드럽게 따라가게 보간함
//  - 1:1 자리(칸막이석·2인석)에 앉은 사람은 좌석 현황판(net/live.js)이 그 자리에 그리므로 여기서는 숨김
//  - 그 밖의 자리(4인석·2층)에 앉은 사람은 presence의 sit으로 그 자리에 앉혀 보여주고, 그 자리는 'peer'로 막아 겹쳐 앉지 못하게 함
//  - 내 화면에만 온 NPC(시뮬)가 앉은 자리도 busy로 알려 다른 사람이 거기 앉지 않게 함
//  - 든 음료(held)·안마 중(mass)도 presence로 보내 다른 사람 화면에 똑같이 보이게 함
//  - 익명: user_id는 보내지 않음. 고민 말하는 사람(talk)은 닉네임·레벨도 안 보내고 '해방이'로만 보임
import '../core/util.js';   // waits for the fonts before anything draws text
import { levelOf, profile } from '../core/profile.js';
import { scene } from '../core/renderer.js';
import { G } from '../core/state.js';
import { PI } from '../core/util.js';
import { npcs, staticSeats } from '../game/npcs.js';
import { player } from '../game/player.js';
import { HELD_SCALE, MENU_MODELS } from '../order/menuModels.js';
import { handHolder, held } from '../order/ordering.js';
import { animateChar, decorate, makeCharacter, setColors } from '../world/characters.js';
import { TABLES } from '../world/floor1.js';
import { SEATS } from '../world/floor2.js';
import { net } from './live.js';

const peers = new Map();               // pid → { ch, m, sig, tx, tz, ty, ry }
let joinedFloor = 0, floorOp = Promise.resolve(), metaTimer = 0, lastSig = '', wired = false;

const r2 = v => Math.round(v * 100) / 100;
const lookSig = m => [m.role, m.name, m.lv, m.color, m.hair, m.live, m.seat, m.sit, m.held, m.mass, (m.busy || []).join(',')].join('|');
const seatKey = s => `${s.table.id}.${s.idx}`;
const seatOf = k => { if (typeof k !== 'string') return null; const [t, i] = k.split('.'); return TABLES[t]?.seats[+i] ?? null; };
function myMeta() {
  const talk = G.role === 'talk', p = player.position, st = G.seated;
  return {
    role: G.role, name: talk ? null : profile.nick, lv: talk ? null : levelOf(profile.count),
    color: profile.color, hair: profile.hair, live: Boolean(st?.live),
    sit: st?.seat && !st.live ? seatKey(st.seat) : null,                    // 4인석·2층·시뮬 대화 중인 내 자리
    held: held ? held.idx : null, mass: Boolean(st?.massage),
    busy: SEATS.filter(s => s.occ === 'npc' && !staticSeats.has(s)).map(seatKey),   // 내 화면에만 온 NPC가 앉은 자리
    x: r2(p.x), z: r2(p.z), y: r2(p.y), ry: r2(player.rotation.y),
  };
}
const decorFor = m => m.role === 'talk' ? { anon: true } : { name: m.name || '익명', level: m.lv ?? 0, halo: true, wings: (m.lv ?? 0) >= 10 };

function syncPeers(list) {
  const seen = new Set();
  for (const m of list) {
    if (!m?.pid || m.pid === net.pid) continue;
    seen.add(m.pid);
    let e = peers.get(m.pid);
    if (!e) {
      const ch = makeCharacter(m.color || '#ff8fab', m.hair || '#4a2f3a');
      ch.position.set(m.x ?? 0, m.y ?? 0, m.z ?? 0); ch.rotation.y = m.ry ?? 0;
      e = { ch, m, sig: '', tx: ch.position.x, tz: ch.position.z, ty: ch.position.y, ry: ch.rotation.y };
      peers.set(m.pid, e);
    }
    e.m = m;
    const sig = lookSig(m);
    if (sig !== e.sig) { e.sig = sig; setColors(e.ch, m.color || '#ff8fab', m.hair || '#4a2f3a'); decorate(e.ch, decorFor(m)); }
    setHeld(e, m.held);
  }
  for (const [pid, e] of peers) if (!seen.has(pid)) { scene.remove(e.ch); peers.delete(pid); }
  applyPeerSeats();
}
// 다른 사람이 앉은 자리(+ 그 사람 화면의 NPC 자리)를 'peer'로 막음. 내 화면의 기본 NPC가 그 자리에 있으면 그 NPC를 숨김
const peerSeats = new Set(), hiddenNpcs = new Set();
function applyPeerSeats() {
  const want = new Set();
  if (G.screen === 'cafe') for (const e of peers.values()) {
    if (e.m.live || e.m.seat) continue;                               // 1:1 실제 대화 자리는 좌석 현황판(live.js)이 맡음
    for (const k of [e.m.sit, ...(Array.isArray(e.m.busy) ? e.m.busy : [])]) { const s = seatOf(k); if (s) want.add(s); }
  }
  for (const s of peerSeats) if (!want.has(s)) { if (s.occ === 'peer') s.occ = null; peerSeats.delete(s); }
  const hide = new Set();
  for (const s of want) {
    if (!s.occ) s.occ = 'peer';                                       // NPC를 다시 배치해 비워졌어도 다시 막음
    if (s.occ === 'peer') peerSeats.add(s);
    else if (s.occ === 'npc' && staticSeats.has(s)) { const n = npcs.find(n => n.ch.userData.seat === s); if (n) hide.add(n.ch); }
  }
  for (const ch of hiddenNpcs) if (!hide.has(ch)) { ch.visible = true; hiddenNpcs.delete(ch); }
  for (const ch of hide) { ch.visible = false; hiddenNpcs.add(ch); }
}
function setHeld(e, idx) {
  idx = Number.isInteger(idx) && MENU_MODELS[idx] ? idx : null;
  if (idx === e.heldIdx) return;
  if (e.holder) { e.holder.parent?.remove(e.holder); e.holder = null; }
  e.heldIdx = idx;
  if (idx == null) return;
  const h = handHolder(), it = MENU_MODELS[idx]();
  it.position.set(0, -0.05, 0.02); it.scale.setScalar(HELD_SCALE); h.add(it); e.ch.userData.inner.add(h); e.holder = h;
}
function onMove(p) {
  const e = peers.get(p.pid); if (!e) return;   // presence가 아직 안 왔으면 다음 이동 때 반영
  e.tx = p.x; e.tz = p.z; e.ty = p.y ?? 0; e.ry = p.ry;
}
function clearPeers() { for (const e of peers.values()) scene.remove(e.ch); peers.clear(); applyPeerSeats(); }

const lerpAngle = (a, b, k) => { const d = ((b - a + PI) % (PI * 2) + PI * 2) % (PI * 2) - PI; return a + d * k; };

// loop.js가 매 프레임 부름
export function walkersTick(dt, t) {
  if (!net) return;
  if (!wired) { wired = true; net.on.peers = syncPeers; net.on.move = onMove; }

  // 1) 카페 화면이면 지금 층 채널에, 아니면 채널 밖으로
  const want = G.screen === 'cafe' ? G.floorNo : 0;
  if (want !== joinedFloor) {
    joinedFloor = want; clearPeers(); lastSig = '';
    floorOp = floorOp.then(() => (want ? net.joinFloor(want, myMeta()) : net.leaveFloor())).catch(e => console.warn('[cafe] 층 채널 연결 실패', e));
  }
  if (!joinedFloor) return;

  // 2) 내 위치 (cafeNet이 초당 5회 + 실제로 움직였을 때만 보냄)
  const p = player.position;
  net.sendMove(p.x, p.z, player.rotation.y, p.y);

  // 3) 역할·겉모습·1:1 자리 여부가 바뀌었으면 presence 갱신 (0.5초마다 확인)
  if ((metaTimer -= dt) <= 0) {
    metaTimer = 0.5;
    const m = myMeta(), sig = lookSig(m);
    if (sig !== lastSig) { lastSig = sig; net.updateMe(m); }
    applyPeerSeats();                                                  // NPC 재배치·자리 비우기로 지워진 표시도 다시 맞춤
  }

  // 4) 다른 사람들: 받은 위치로 부드럽게 이동
  const k = 1 - Math.exp(-dt * 9), inCafe = G.screen === 'cafe';
  for (const e of peers.values()) {
    const ch = e.ch, hidden = !inCafe || e.m.live || Boolean(e.m.seat);
    ch.visible = !hidden; if (hidden) continue;
    const seat = seatOf(e.m.sit), inner = ch.userData.inner;
    if (seat) {                                                        // 앉아 있으면 그 자리에 고정 (이동 broadcast보다 정확)
      ch.position.set(seat.x, seat.y ?? 0.45, seat.z); ch.rotation.y = seat.ry;
      animateChar(ch, t, false, dt);
      if (e.m.mass) {                                                  // 안마의자: 내 화면과 같은 달달달
        inner.position.y = Math.abs(Math.sin(t * 18)) * 0.025 + Math.sin(t * 47) * 0.006;
        inner.rotation.z = Math.sin(t * 9) * 0.035; inner.rotation.x = Math.sin(t * 13) * 0.02;
      } else inner.rotation.x = 0;
      continue;
    }
    inner.rotation.x = 0;
    const dx = e.tx - ch.position.x, dz = e.tz - ch.position.z, far = Math.hypot(dx, dz);
    if (far > 4) ch.position.set(e.tx, e.ty, e.tz);                  // 순간이동(입장·층 이동)은 바로
    else { ch.position.x += dx * k; ch.position.z += dz * k; ch.position.y += (e.ty - ch.position.y) * k; }
    ch.rotation.y = lerpAngle(ch.rotation.y, e.ry, k);
    animateChar(ch, t, far > 0.06 && e.ty < 0.05, dt);
  }
}
