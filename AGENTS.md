# 연애해방 클라이언트 (lovefree-client) 작업 지침

연애 고민을 익명으로 나누고 해결 후기와 "해방 장소"를 공유하는 서비스의 React 클라이언트.
API 서버는 별도 저장소 `lovefree-server`(로컬 경로 `../lovefree-server`)에 있다.
배포: https://lovefree.vercel.app (Vercel), API: https://lovefree-server.onrender.com (Render).
서비스의 목적·범위·기능별 규칙과 완료 기준은 [docs/PRD.md](docs/PRD.md)에 있다. 기능을 추가·변경하면 PRD의 해당 FR·업무 규칙도 함께 고친다.

## 기술 스택과 폴더 구조
- React 19, React Router 8 (`createBrowserRouter` + loader), Vite 8, TypeScript 6, Tailwind CSS 4, axios, `@supabase/supabase-js`, Node 24.x, ESM.
- 패키지 매니저는 `npm`만 사용 (`package-lock.json` 커밋됨, pnpm/yarn lockfile 추가 금지).
- `src/routes.tsx`: 라우터 정의, 페이지 loader, `paths` 대응표, `usePageTitle`, 전역 Context(확인창·토스트·로그인 팝업).
- `src/types.ts`: 이동 가능한 페이지 이름(`Page`), 메뉴 활성 표시(`ActivePage`).
- `src/pages/`: 화면과 화면 전용 컴포넌트.
- `src/data/`: API 서버 호출 함수 (`feedPosts.ts` 글·댓글, `places.ts` 장소·후기, `hotTopics.ts` 검색어·관리자, `inquiries.ts` 문의, `account.ts` 탈퇴).
- `src/lib/api.ts`: axios 인스턴스 (토큰 자동 첨부, `ApiError`로 에러 정리). `src/lib/supabase.ts`: 브라우저 Supabase 클라이언트 (로그인·Storage 용도).
- `src/lib/`: 그 밖의 훅·헬퍼 (`useSession`, `useIsAdmin`, `googleSignIn`, `kakao`, `confirm`, `toast`, `loginPrompt`).
- `cafe/`: 3D 카페. 별도 Vite 프로젝트 (vanilla JS + three.js, 자체 `package.json`). 구조는 `cafe/docs/ARCHITECTURE.md` 참고.

## 검증 명령
변경한 부분에 맞는 검사를 골라 실행하고 결과를 보고한다.
- TypeScript·컴포넌트·라우트 변경: `npm run typecheck`
- 소스 변경: `npm run lint` (또는 `npx eslint <바꾼 파일>`)
- Vite 설정·`vercel.json`·배포 관련 변경: `npm run build` (`tsc -b` 포함)
- `cafe/` 변경: `npm run build --prefix cafe`
- `npm test`는 아직 자리만 있는 스크립트(테스트 없음). 통과했다고 동작이 검증된 것으로 보고하지 않는다.
- 화면 동작은 `npm run dev`(http://localhost:5173)로 확인. 데이터가 보이려면 `../lovefree-server`에서 `npm run dev`(http://localhost:3000)도 켜야 한다.

## 코드만 봐서는 알 수 없는 규칙
### 데이터 요청 경로
- 글·댓글·공감·저장·장소·문의·검색어·프로필 같은 데이터는 반드시 `src/lib/api.ts`의 `api`로 API 서버를 거친다. 클라이언트에서 `supabase.from(...)`이나 `supabase.rpc(...)`로 테이블을 직접 조회하지 않는다.
- 브라우저에서 Supabase를 직접 쓰는 예외는 세 가지뿐이다: 로그인(Supabase Auth), 장소 후기 사진 업로드(`src/data/places.ts`의 Storage), `cafe/`의 Realtime.
- `VITE_API_URL`에는 `/api`를 붙이지 않는다. 요청 경로는 `/api/...`로 시작한다.
- axios `timeout: 60000`은 Render 무료 서버가 잠들었다 깨어나는 시간 때문이다. 줄이지 않는다.
- 서버 응답 형태는 `../lovefree-server`의 컨트롤러에서 확인한다. 목록은 이름 붙은 키(`{ posts }`, `{ reviews }`, `{ places }`, `{ inquiries }`), 삭제는 빈 `204`, 생성은 `201 { success: true }`, 에러는 `{ success: false, message, code }`. 형태를 바꿀 땐 두 저장소를 함께 바꾼다.
- 에러는 `ApiError`(`status`, `code`)로 받는다. `code`는 DB 에러 코드(예: `23505` = 중복).

### 인증과 권한
- 로그인은 브라우저의 Supabase Auth가 담당한다(이메일·Google). 서버로 옮기지 않는다.
- 실제 권한 검사는 서버(미들웨어)와 DB(RLS)가 한다. `useIsAdmin`, 로그인 팝업, 버튼 숨김은 사용자 편의용일 뿐 보안 장치가 아니다.
- 관리자 여부는 `profiles.user_type = 'admin'`에서 온다(`GET /api/auth/me`).
- 탈퇴한 사용자의 글·댓글은 지우지 않고 회색 "떠난 해방이"로 표시한다.
- 서버 CORS는 `lovefree.vercel.app`만 허용하므로 Vercel 미리보기(preview) 배포에서는 API 호출이 실패하는 게 정상이다.

### 라우팅과 배포
- 새 페이지를 만들면 `src/types.ts`의 `Page`와 `src/routes.tsx`의 `paths`에 추가하고, 라우트 컴포넌트에서 `usePageTitle("<이름>")`을 호출해 탭 제목이 "<이름> | 연애해방"이 되게 한다.
- `vercel.json`에서 `/cafe`, `/cafe/`, `/cafe/:path+` 규칙은 마지막 catch-all(`/(.*)` → `/index.html`)보다 앞에 둔다. `/cafe`와 `/cafe/`를 따로 둔 이유는 `:path*`가 빈 경로에서 동작하지 않기 때문이다.
- 카페는 Vite `base: '/cafe/'`로 빌드되고 같은 출처(origin)로 프록시되어 사이트의 Supabase 로그인 세션(localStorage)을 공유한다. 카페 자산 경로는 `/cafe/` 아래에 둔다.
- 아직 배포 안 한 카페 코드를 로컬에서 볼 때: 카페를 5173에서 띄우고 `CAFE_DEV_URL=http://localhost:5173 npm run dev`.

### DB 변경
- 이 저장소에는 사이트용 SQL이 없다. 테이블·뷰·RLS 변경은 `../lovefree-server/supabase/`에 다음 번호의 SQL 파일(예: `017_...sql`)로 추가하고, 사용자가 Supabase SQL Editor에서 직접 실행한다.
- 카페용 SQL만 `cafe/supabase/`에 있다.

## 보안 경계
- `VITE_` 접두사는 브라우저에 공개되어도 되는 값에만 쓴다: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_API_URL`, `VITE_KAKAO_MAP_KEY`, `VITE_GOOGLE_CLIENT_ID` (카페는 `VITE_SUPABASE_PUBLISHABLE_KEY`).
- `SUPABASE_SECRET_KEY`·`service_role` 키는 클라이언트 코드, `.env.example`, 테스트 어디에도 넣지 않는다.
- `.env.local`, `cafe/.env`는 읽거나 수정하지 않는다. `.env.example`은 빈 값이나 placeholder만 둔다.
- 사용자가 입력한 텍스트를 `innerHTML`·`dangerouslySetInnerHTML`에 넣지 않는다. 지금의 두 곳(`Places.tsx` 지도 핀, `CategoryIcon.tsx`)은 코드에 고정된 SVG 경로와 숫자만 넣는다.

## 작성 규칙
- 화면 문구와 에러 메시지는 한국어로, 친근한 말투("~해요")로 쓴다.
- 커밋 메시지는 `feat: ...`, `fix: ...`, `chore: ...` 형식.
