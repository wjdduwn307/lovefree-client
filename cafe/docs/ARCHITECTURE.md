# 연애해방 3D 상담카페 — 구조 & 실시간 설계

## 1. 모듈 구조 (`src/`)

| 폴더 | 파일 | 하는 일 |
|---|---|---|
| core | `util.js` | `$`, `$$`, `sleep`, `PI` + 폰트 로딩 대기(모든 모듈이 이걸 먼저 import) |
| | `state.js` | 여러 모듈이 **읽고 바꾸는** 값 `G` (screen, role, seated, floorNo, 카메라 각도 등) |
| | `profile.js` | 닉네임·색·상담 횟수 (지금은 localStorage → 연결 후 Supabase) |
| | `renderer.js` | renderer, scene, camera, 기본 조명 |
| | `helpers.js` | box/cyl/sphere, 충돌 박스, 라벨 스프라이트 |
| world | `characters.js` | 캐릭터 생성·꾸미기(이름표, 링, 날개, 말풍선)·애니메이션 |
| | `textures.js`, `furniture.js` | 캔버스 텍스처, 의자·테이블·소파 |
| | `floor1.js`, `floor2.js`, `hearts.js` | 1층/2층 공간, 좌석 데이터(`TABLES`, `SEATS`) |
| game | `player.js` | 내 캐릭터, 충돌 |
| | `npcs.js` | NPC 배치 (← 연결 후 **원격 플레이어**로 교체할 곳) |
| | `seating.js` | 앉기/일어나기, 대기, 1:1·4인석 시작, 소파 자리 이동 |
| | `flow.js` | 화면 전환, 입장, 층 이동, 재접속 시작점 |
| | `input.js`, `proximity.js`, `loop.js` | 입력, 거리별 표시, 카메라·메인 루프 |
| chat | `chat.js`, `groupChat.js`, `freeChat.js` | 1:1 / 4인석 / 소파석 자유 채팅 UI |
| order | `menuModels.js`, `ordering.js` | 메뉴 모형, 주문·받기·반납 |
| audio | `ambience.js` | 카페 소리(합성) |
| ui | `menuScreen.js`, `modals.js` | 메인 화면, 팝업·토스트 |
| net | `cafeNet.js` | **Supabase 연결 레이어** (아직 게임에 안 붙임) |

`main.js`가 모듈을 원래 순서대로 불러오고, 마지막에 시작 코드(메인 화면 배치 → 재접속 확인 → 루프 시작)를 실행합니다.
`?debug`를 붙여 열면 `window.__cafe`로 상태를 볼 수 있어요.

## 2. 무엇을 어디로 보내나

| 데이터 | 경로 | 이유 |
|---|---|---|
| 위치·방향·점프 | 층 채널 broadcast `mv` (초당 10회, 움직일 때만) | 빠르고 많음 → DB 안 거침 |
| 겉모습·이름·레벨·앉은 자리·**든 음료**·고민 제목 | 층 채널 **presence** | 접속하면 바로 현재 상태를 받음 |
| 좌석 점유 | DB `cafe_seats` + RPC `claim_seat` | 동시에 앉으면 한 명만 성공해야 함 |
| 방(1:1, 4인석, 소파) / 메시지 | DB + 트리거 → 방 채널 broadcast | 기록·신고·횟수 인정이 필요 |
| 입력 중… | 방 채널 broadcast `typing` | 저장 불필요 |
| 상담 횟수 | RPC `finish_session` (서버가 조건 확인) | 클라이언트 조작 방지 |
| 주문 진행(바리스타) | 클라이언트만 | 나에게만 보이는 연출, 결과(든 음료)만 presence로 |

## 3. 채널

```
cafe:f1, cafe:f2        (private, 로그인 사용자 누구나)
  presence key = pid    { pid, role, name, lv, color, hair, live, seat:'b0.1'|null(1:1 실제 대화), sit:'q0.2'|null(그 밖의 자리),
                          held:0~5|null(든 음료), mass(안마 중), busy:['q0.1',…](내 화면에만 온 NPC 자리), title, x, z, y, ry }
                        → 받은 쪽은 sit·busy 자리를 'peer'로 막아 겹쳐 앉지 못하게 하고, 그 자리의 내 NPC는 숨김
  broadcast 'mv'        { pid, x, z, ry, y }

room:<room_id>          (private, 그 방 멤버만 — realtime.messages RLS)
  'message'  ← DB 트리거   { id, name, body, at }      ※ user_id 없음
  'member'   ← DB 트리거   { name, role, left }
  'room'     ← DB 트리거   { status:'waiting'|'active'|'closed', topic }
  'typing'   ← 클라이언트  {}
```

- 해방이(talk)는 presence에 `name:'해방이'`, `lv:null`만 보냄. 모든 식별은 접속마다 새로 만드는 `pid`.
- 4인석 표지판의 0/1·0/3, 다른 사람 머리 위 고민 제목은 presence의 `seat`·`role`·`title`로 계산.
- 층을 옮기면 이전 층 채널을 나가고 새 층 채널에 들어감 → 각 층은 자기 층 사람만 받음.

## 4. 주요 흐름

**1:1** — 해방이가 빈 자리에 앉음 → `claim_seat(t0,0,'talk',제목)` → 방 `waiting` → 방 채널 구독.
들어주는 사람이 맞은편에 앉음 → `claim_seat(t0,1,'listen')` → 같은 방 `active` → 둘 다 `room` 이벤트로 채팅 시작.

**4인석** — 앉을 때마다 같은 방에 멤버 추가. 해방이 2명째 / 들어주는 사람 4명째는 `role_full`로 거절. 4명이 되면 `active`.

**소파석** — 앉기만 하면 방 없음. `채팅 참여하기` → `join_sofa_chat()` → 그 소파 테이블 방에 참여(최대 4명 = 좌석 수).

**상담 마치기** — `finish_session(room)`: 들어주는 사람이 그 방에서 2번 이상 말했고 해방이가 있었으면 1회 인정(방마다 1번).

**끊김** — 앉아 있는 동안 20초마다 `heartbeat()`. 45초 넘게 없으면 `cafe_cleanup_stale()`(pg_cron 1분)이 자리·방 해제.
다시 접속하면 sessionStorage에 남은 층의 시작점(1층 출입구 / 2층 계단 앞)에서 시작하고, 자리는 새로 앉아야 함.

## 5. 안전장치

- 테이블은 **본인 행만** select. 메시지 기록은 `sender_id`가 빠진 뷰 `cafe_room_messages`로만, 차단한 사람 메시지는 제외.
- 쓰기는 전부 `security definer` RPC. `listen_count`는 컬럼 권한으로 직접 수정 불가.
- 도배 방지: 5초에 5개 초과 시 `slow down`.
- 신고·차단: `report_message(message_id, reason, block)` — 상대 user_id는 서버만 앎.
- 남은 일: 욕설 필터, 위기 표현 감지 시 도움 안내(클라이언트) + `flagged` 표시(서버), 메시지 보관 기간 정책.

## 6. 연결 순서 (다음 단계)

1. `schema.sql` 실행 → pg_cron 줄 주석 해제, Realtime 설정에서 **Allow public access 끄기**(private 채널만).
2. `profile.js`를 Supabase 프로필(`profiles.nickname` + `cafe_profiles`)로 교체.
3. `flow.startCafe`에서 `net.joinFloor()`, 층 이동 때 다시 `joinFloor`.
4. `npcs.js` 대신 `net.on.peers/move`로 원격 캐릭터 생성·보간(위치는 100ms마다 오므로 lerp).
5. `seating.js`의 앉기 → `net.claimSeat` 결과에 따라 대기/시작, 채팅 전송 → `net.sendMessage`.
6. 연애해방 React 앱에서는 `/cafe` 페이지가 이 번들을 lazy import (메인 번들과 분리).
