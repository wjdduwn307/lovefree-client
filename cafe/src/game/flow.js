import '../core/util.js';   // waits for the fonts before anything draws text
import { Ambience } from '../audio/ambience.js';
import { closeChat } from '../chat/chat.js';
import { renderer, scene, sun } from '../core/renderer.js';
import { G } from '../core/state.js';
import { $, $$, PI, sleep } from '../core/util.js';
import { keys, resetJoy } from './input.js';
import { PITCH0, snapCamera } from './loop.js';
import { populate } from './npcs.js';
import { SPAWN, decoratePlayer, player } from './player.js';
import { dismissSim, setSeatHud, updatePrompt } from './seating.js';
import { resetOrder } from '../order/ordering.js';
import { placeMenu, refreshMenu, refreshRoleChip } from '../ui/menuScreen.js';
import { closeModal, openModal, toast } from '../ui/modals.js';
import { DOOR, ST1, ground } from '../world/floor1.js';
import { F1_LIGHTS, F2_LIGHTS, OX, ST2, hemi, oppositeOf } from '../world/floor2.js';
import { net, refreshBoard, resetRemotes } from '../net/live.js';

/* ---------- transitions ---------- */
const fadeEl = $('#fade');
export async function transition(fn) {
  G.transitioning = true; updatePrompt();
  fadeEl.classList.add('on'); await sleep(360);
  fn(); snapCamera();
  await sleep(120); fadeEl.classList.remove('on'); await sleep(300);
  G.transitioning = false;
}
export function startCafe(r, floor = 1) {
  closeModal('#roleModal');
  Ambience.start();
  transition(() => {
    setFloorEnv(1); G.screen = 'cafe'; G.role = r; G.seated = null; G.camYaw = 0; G.camPitch = PITCH0; G.camZoom = 0.85; document.body.classList.remove('menu-screen');
    populate(r); resetRemotes(); decoratePlayer(); refreshRoleChip();
    player.position.set(SPAWN.x, 0, SPAWN.z); player.rotation.y = PI;
    if (floor === 2) { setFloorEnv(2); player.position.set(ST2.x1 + 1.5, 0, 5.0); player.rotation.y = PI / 2; }
    $('#menu').classList.add('hidden'); document.body.classList.add('cafe');
    saveSession();
  });
  if (floor === 2 || startCafe.reconnect) { startCafe.reconnect = false; setTimeout(() => toast('🔄 다시 연결됐어요', 2200), 800); return; }
  setTimeout(() => toast(r === 'listen' ? '💭 말풍선이 있는 해방이 맞은편에 앉아보세요' : '🙋 천사 링을 단 사람 맞은편에 앉아보세요', 3200), 800);
}
$('#goListen').addEventListener('click', () => startCafe('listen'));
function syncSoundBtn() { const on = Ambience.enabled; $('#soundBtn').textContent = on ? '🔊 카페 소리' : '🔇 소리 꺼짐'; $('#soundBtn').classList.toggle('off', !on); }
$('#soundBtn').addEventListener('click', () => { Ambience.toggle(); syncSoundBtn(); });
syncSoundBtn();
$('#goTalk').addEventListener('click', () => startCafe('talk'));
G.waitToken = 0;
function leaveSeatState() {
  G.waitToken++; closeModal('#titleModal'); closeModal('#relaxModal');
  if (G.seated) {
    closeChat();
    const st = G.seated; G.seated = null;
    if (st.live) net.leaveSeat().then(refreshBoard, refreshBoard);
    if (st.mode === 'chat') dismissSim(st.partner);
    if (st.mode !== 'npc') st.seat.occ = null;
    if (!st.group) { const o = oppositeOf(st.seat); if (o.occ === 'reserved') o.occ = null; }
  }
  document.body.classList.remove('seated', 'casual'); setSeatHud();
}
function goHome() {
  if (G.transitioning) return;
  try { sessionStorage.removeItem(SESSION_KEY); } catch (e) {}
  Ambience.stop(); resetOrder();
  transition(() => {
    leaveSeatState();
    setFloorEnv(1); G.screen = 'menu'; G.role = null; populate('listen'); resetRemotes(); placeMenu(); refreshMenu();
    $('#menu').classList.remove('hidden'); document.body.classList.remove('cafe'); document.body.classList.add('menu-screen');
  });
}
$('#homeBtn').addEventListener('click', goHome);
/* ---------- floors ---------- */
export const SESSION_KEY = 'yh_cafe_session';
function saveSession() { try { if (G.screen === 'cafe' && G.role) sessionStorage.setItem(SESSION_KEY, JSON.stringify({ role: G.role, floor: G.floorNo })); } catch (e) {} }
export function setFloorEnv(n) {
  G.floorNo = n; saveSession(); const two = n === 2, ox = two ? OX : 0;
  F1_LIGHTS.forEach(l => (l.visible = !two)); F2_LIGHTS.forEach(l => (l.visible = two));
  sun.position.set(8 + ox, 18, 10); sun.target.position.set(ox, 0, 0); sun.intensity = two ? 0.45 : 2.1;
  hemi.intensity = two ? 0.5 : 1.5;
  const bg = two ? '#2a1d17' : '#fbe9e2';
  scene.background.set(bg); scene.fog.color.set(bg); ground.material.color.set(two ? '#2a1d17' : '#f2d6cb');
  renderer.toneMappingExposure = two ? 1.0 : 1.15;
  Ambience.setLevel(two ? 0.5 : 0.9);
}
const inUpZone = () => G.floorNo === 1 && player.position.x > ST1.x0 - 0.5 && player.position.x < ST1.x0 + 0.05 && player.position.z > ST1.z0 + 0.1 && player.position.z < ST1.z1;   // basically touching the first step
const inDownZone = () => G.floorNo === 2 && player.position.x < ST2.x1 + 0.95 && player.position.x > ST2.x1 - 0.1 && player.position.z > ST2.z0 + 0.9 && player.position.z < ST2.z1;
let atStairs = false;
export function checkStairs() {
  if (G.screen !== 'cafe' || G.seated || G.transitioning) { atStairs = false; return; }
  const z = inUpZone() || inDownZone();
  if (z && !atStairs && !$$('.modal').some(m => !m.classList.contains('hidden'))) {
    const up = G.floorNo === 1;
    $('#flIco').textContent = up ? '☕️' : '⬇️';
    $('#flTitle').textContent = up ? '2층으로 올라가기' : '1층으로 내려가기';
    $('#flSub').textContent = up ? '조용하고 아늑한 우드 라운지로 올라갈까요?' : '다시 1층 카페로 내려갈까요?';
    $('#flYes').textContent = up ? '올라가기' : '내려가기';
    for (const k in keys) keys[k] = false; resetJoy(); openModal('#floorModal');
  }
  atStairs = z;
}
export function stayFloor() {
  closeModal('#floorModal');
  if (G.floorNo === 1) { player.position.x = Math.min(player.position.x, 7.0); player.rotation.y = -PI / 2; }
  else { player.position.x = Math.max(player.position.x, ST2.x1 + 1.1); player.rotation.y = PI / 2; }
  atStairs = false;
}
export function changeFloor() {
  closeModal('#floorModal');
  const up = G.floorNo === 1;
  transition(() => {
    setFloorEnv(up ? 2 : 1);
    if (up) { player.position.set(ST2.x1 + 1.5, 0, 5.0); player.rotation.y = PI / 2; }
    else { player.position.set(6.9, 0, 6.6); player.rotation.y = -PI / 2; }
    atStairs = false;
  });
  setTimeout(() => toast(up ? '🪵 2층 · 우드 라운지' : '☕ 1층 · 상담 카페'), 600);
}
$('#flNo').addEventListener('click', stayFloor);
$('#floorModal').addEventListener('click', e => { if (e.target === $('#floorModal')) stayFloor(); });
$('#flYes').addEventListener('click', changeFloor);
// walking up to the entrance door asks to go back to the main screen
let atDoor = false;
const inDoorZone = () => Math.abs(player.position.x - DOOR.x) < DOOR.half + 0.2 && player.position.z > 7.9;
export function checkDoor() {
  if (G.screen !== 'cafe' || G.seated || G.transitioning) { atDoor = false; return; }
  const inZone = inDoorZone();
  if (inZone && !atDoor) { for (const k in keys) keys[k] = false; resetJoy(); openModal('#exitModal'); }
  atDoor = inZone;
}
export function stayInCafe() { closeModal('#exitModal'); player.position.z = Math.min(player.position.z, 7.6); player.rotation.y = PI; atDoor = false; }
$('#exNo').addEventListener('click', stayInCafe);
$('#exitModal').addEventListener('click', e => { if (e.target === $('#exitModal')) stayInCafe(); });
$('#exYes').addEventListener('click', () => { closeModal('#exitModal'); goHome(); });

