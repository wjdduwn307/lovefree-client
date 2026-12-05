import '../core/util.js';   // waits for the fonts before anything draws text
import { levelOf, profile } from '../core/profile.js';
import { G } from '../core/state.js';
import { $ } from '../core/util.js';
import { MENU_POS, decoratePlayer, player } from '../game/player.js';
import { setColors } from '../world/characters.js';

/* ================= state ================= */
G.screen = 'menu'; G.role = null; G.seated = null; G.transitioning = false;

export function refreshMenu() {
  const lv = levelOf(profile.count), into = profile.count % 5;
  $('#mNick').textContent = profile.nick; $('#mRoleNick').textContent = profile.nick;
  $('#mLv').textContent = `Lv.${lv}${lv >= 10 ? ' 🪽' : ''}`;
  $('#mBar').style.width = (into / 5 * 100) + '%';
  $('#mCount').textContent = `들어준 고민 ${profile.count}회`;
  $('#mNext').textContent = `Lv.${lv + 1}까지 ${5 - into}회`;
  setColors(player, profile.color, profile.hair);
  decoratePlayer();
}
export function refreshRoleChip() {
  const lv = levelOf(profile.count);
  $('#roleChip').innerHTML = G.role === 'listen'
    ? `🙋 들어주는 중 · ${esc(profile.nick)} <span class="lv">Lv.${lv}</span>`
    : '💭 익명 <b style="color:#6a55c9">해방이</b>로 참여 중';
}
export const esc = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function placeMenu() {
  player.position.set(MENU_POS.x, 0, MENU_POS.z); player.rotation.y = 0;
}

