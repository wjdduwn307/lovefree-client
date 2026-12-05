// 연애해방 3D 상담카페 — entry. Modules run in this order (the same order the old single file ran in).

import './core/util.js';
import './core/profile.js';
import './core/renderer.js';
import './core/helpers.js';
import './world/characters.js';
import './data/menu.js';
import './world/textures.js';
import './world/furniture.js';
import './world/floor1.js';
import './world/floor2.js';
import './world/hearts.js';
import './game/npcs.js';
import './game/player.js';
import './audio/ambience.js';
import './ui/menuScreen.js';
import './ui/modals.js';
import './game/flow.js';
import './game/seating.js';
import './chat/groupChat.js';
import './chat/chat.js';
import './chat/freeChat.js';
import './order/menuModels.js';
import './order/ordering.js';
import './game/input.js';
import './game/proximity.js';
import './game/loop.js';
import './debug.js';

import { SESSION_KEY, startCafe } from './game/flow.js';
import { frame } from './game/loop.js';
import { placeMenu, refreshMenu } from './ui/menuScreen.js';
import { initProfile } from './core/profile.js';
import { initLive } from './net/live.js';
import { setupLive } from './game/seating.js';
import { toast } from './ui/modals.js';
import { populate } from './game/npcs.js';

// ---- start-up: runs once every module above has finished loading ----
// 사이트에서 로그인한 계정의 카페 프로필(닉네임·색)을 먼저 불러옴. 로그인 안 했으면 사이트 홈으로 이동
const needsNickname = await initProfile();
await initLive(); setupLive();             // 로그인했으면 1:1 자리에서 실제 사람과 대화
placeMenu(); populate('listen'); refreshMenu();
// 연결이 끊겼다가 다시 들어오면(새로고침 포함) 마지막 층의 시작 지점에서 이어서
let reconnecting = false;
// 새로고침했을 때만 이어서 들어감. 사이트에 갔다가 '입장하기'나 뒤로 가기로 다시 오면 카페 홈 화면부터
// (사이트와 카페가 같은 주소라 sessionStorage가 남아 있어서, 확인 안 하면 1층 입구로 바로 들어가 버림)
const isReload = performance.getEntriesByType('navigation')[0]?.type === 'reload';
if (!isReload) try { sessionStorage.removeItem(SESSION_KEY); } catch (e) {}
try { const ss = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null'); if (ss && (ss.role === 'listen' || ss.role === 'talk')) { reconnecting = true; startCafe.reconnect = true; startCafe(ss.role, ss.floor === 2 ? 2 : 1); } } catch (e) {}
// 처음 온 사람은 카페에서 쓸 닉네임부터 정하게 함
if (needsNickname && !reconnecting) { document.getElementById('profileBtn').click(); toast('카페에서 쓸 닉네임을 정해주세요 ☕'); }
requestAnimationFrame(frame);
