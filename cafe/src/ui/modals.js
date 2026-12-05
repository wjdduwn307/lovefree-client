import '../core/util.js';   // waits for the fonts before anything draws text
import { COLORS, HAIRS, profile, save, saveRemote } from '../core/profile.js';
import { $, $$ } from '../core/util.js';
import { player } from '../game/player.js';
import { refreshMenu } from './menuScreen.js';
import { setColors } from '../world/characters.js';

/* ---------- modals ---------- */
export function openModal(id) { $(id).classList.remove('hidden'); }
export function closeModal(id) { $(id).classList.add('hidden'); }
$$('.modal').forEach(m => {
  m.addEventListener('click', e => { if (e.target === m || e.target.hasAttribute('data-close')) m.classList.add('hidden'); });
});
$('#enterBtn').addEventListener('click', () => openModal('#roleModal'));
$('#helpBtn').addEventListener('click', () => openModal('#helpModal'));
$$('.tabs button').forEach(b => b.addEventListener('click', () => {
  $$('.tabs button').forEach(x => x.classList.toggle('on', x === b));
  $$('[data-panel]').forEach(p => p.classList.toggle('hidden', p.dataset.panel !== b.dataset.tab));
}));
// profile
let draft = {};
function renderSwatches(el, list, key) {
  el.innerHTML = '';
  for (const c of list) {
    const s = document.createElement('button'); s.className = 'sw' + (draft[key] === c ? ' on' : ''); s.style.background = c;
    s.setAttribute('aria-label', c);
    s.onclick = () => { draft[key] = c; renderSwatches(el, list, key); setColors(player, draft.color, draft.hair); };
    el.appendChild(s);
  }
}
$('#profileBtn').addEventListener('click', () => {
  draft = { color: profile.color, hair: profile.hair };
  $('#pNick').value = profile.nick;
  renderSwatches($('#pColor'), COLORS, 'color'); renderSwatches($('#pHair'), HAIRS, 'hair');
  openModal('#profileModal');
});
$('#profileModal').addEventListener('click', e => {
  if (e.target === $('#profileModal') || e.target.hasAttribute('data-close')) setColors(player, profile.color, profile.hair);
});
$('#pSave').addEventListener('click', () => {
  profile.nick = $('#pNick').value.trim().slice(0, 8) || '익명의연애러';
  profile.color = draft.color; profile.hair = draft.hair; save(); refreshMenu(); closeModal('#profileModal');
  saveRemote().then(ok => { if (!ok) toast('프로필을 계정에 저장하지 못했어요. 잠시 후 다시 저장해 주세요'); });
});

/* ---------- toast ---------- */
let toastT;
export function toast(text, ms = 2600) {
  const t = $('#toast'); t.textContent = text; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms);
}

