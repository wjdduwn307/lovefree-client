import '../core/util.js';   // waits for the fonts before anything draws text
import { addMsg, chatEl, chatInput, hideTyping, msgsEl, pick, showChat } from './chat.js';
import { levelOf, profile } from '../core/profile.js';
import { G } from '../core/state.js';
import { $, $$ } from '../core/util.js';
import { npcs } from '../game/npcs.js';
import { sliding } from '../game/seating.js';
import { toast } from '../ui/modals.js';

/* ---------- 2층 소파석 자유 채팅 (join if you like) ---------- */

const FREE_CHATTER = ['여기 소파 진짜 푹신하다', '오늘 날씨 좋네요 ㅎㅎ', '2층 조명 분위기 너무 좋아요', '다들 뭐 마시고 계세요?',
  '저는 썸 레모네이드요 🍋', '창밖 보면서 멍때리는 중', '주말에 뭐 하세요?', '요즘 듣는 노래 추천해 주실 분~',
  '여기 안마의자 써보신 분?', '두쫀쿠 먹어봤는데 진짜 쫀득해요'];
export const FREE_REPLY = ['오 맞아요 ㅋㅋ', '반가워요! 👋', '헉 저도요', '그거 좋다~', 'ㅎㅎ 공감해요', '오 처음 들어봐요!', '좋은 하루 보내요 ☺️'];
export const free = { joined: false, timer: 0, people: [], room: null };
// always a real boolean: callers pass it to classList.toggle(name, force), where undefined means 'flip'
export const inSofa = () => Boolean(G.screen === 'cafe' && G.seated && G.seated.solo && G.seated.table.kind === 'sofa');
const SOFA_NAME = { s0: 'A', s1: 'B', s2: 'C', s3: 'D' };
export const freeSay = (p, t) => addMsg(t, 'them', `${p.emoji} ${p.name} Lv.${p.lv}`);
function joinFree() {
  if (!inSofa()) return;
  if (!free.joined) {
    free.joined = true; free.room = G.seated.table; G.chatSession++; hideTyping(); msgsEl.innerHTML = '';
    free.people = npcs.filter(n => n.free && n.seat.table === free.room).map(n => n.data);
    addMsg(`💬 소파석 ${SOFA_NAME[free.room.id] || ''} 자유 채팅에 들어왔어요 · 이 테이블에 앉은 사람끼리만 보여요`, 'sys');
    addMsg(`나는 ${G.role === 'talk' ? '익명 해방이' : `${profile.nick} Lv.${levelOf(profile.count)}`}로 보여요 · 데모라 다른 사람은 NPC예요`, 'sys');
    if (free.people.length) { const s = G.chatSession; setTimeout(() => { if (s === G.chatSession && free.joined) freeSay(free.people[0], '어서와요~ 👋'); }, 900); }
    else addMsg('아직 이 테이블엔 나 혼자예요 · 누가 앉으면 같이 이야기할 수 있어요', 'sys');
    free.timer = 4 + Math.random() * 4;
  }
  $('#chatTitle').textContent = `💬 소파석 ${SOFA_NAME[free.room.id] || ''} 자유 채팅`; $('#chatAvatar').textContent = '🛋️'; $('#endBtn').textContent = '나가기';
  $('#chatSub').textContent = `● ${free.people.length + 1}/4명 참여 중`;
  chatInput.placeholder = '자유롭게 이야기해요';
  showChat(true);
}
export function leaveFree(silent) {
  if (!free.joined) return;
  free.joined = false; G.chatSession++; hideTyping(); showChat(false);
  if (!silent) toast('💬 자유 채팅에서 나왔어요');
}
export function freeTick(dt) {
  const sofa = inSofa();
  if (free.joined && (!sofa || G.seated.table !== free.room)) leaveFree(true);
  const show = !!sofa && !sliding && !chatEl.classList.contains('show') && !$$('.modal').some(m => !m.classList.contains('hidden'));
  const w = $('#freeBtn');
  if (show !== w.classList.contains('show')) { w.textContent = free.joined ? '💬 채팅창 열기' : '💬 채팅 참여하기'; w.classList.toggle('show', show); }
  if (free.joined && free.people.length && (free.timer -= dt) <= 0) { free.timer = 7 + Math.random() * 7; freeSay(free.people[Math.floor(Math.random() * free.people.length)], pick(FREE_CHATTER)); }
}
$('#freeBtn').addEventListener('click', joinFree);

