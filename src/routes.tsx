import { useCallback, useEffect, useRef, useState } from "react"
import {
  Navigate,
  Outlet,
  RouterProvider,
  ScrollRestoration,
  createBrowserRouter,
  redirect,
  useLoaderData,
  useNavigate,
  type LoaderFunctionArgs,
} from "react-router"
import {
  fetchComments,
  fetchDeletionLogs,
  fetchHiddenPosts,
  fetchMyPosts,
  fetchMyProfile,
  fetchPost,
  fetchPosts,
  fetchSavedPosts,
  isSignedIn,
  searchPosts,
} from "./data/feedPosts"
import {
  fetchAdminTerms,
  fetchIsAdmin,
  recordSearch,
} from "./data/hotTopics"
import {
  fetchMyPlaceReviews,
  fetchPlaceReviews,
  fetchSavedPlaces,
} from "./data/places"
import { fetchInquiries } from "./data/inquiries"
import {
  ConfirmContext,
  PromptReasonContext,
  type ConfirmOptions,
  type PromptOptions,
} from "./lib/confirm"
import { LoginPromptContext, usePromptLogin } from "./lib/loginPrompt"
import { ToastContext } from "./lib/toast"
import { supabase } from "./lib/supabase"
import Admin from "./pages/Admin"
import ConfirmDialog from "./pages/ConfirmDialog"
import Detail from "./pages/Detail"
import DetailwithReview from "./pages/DetailwithReview"
import Feed from "./pages/Feed"
import FeedReviews from "./pages/Feed_Reviews"
import Home, { Icon } from "./pages/Home"
import LoginModal, { ResetPasswordModal } from "./pages/LoginModal"
import MyPosts from "./pages/MyPosts"
import Profile from "./pages/Profile"
import Places from "./pages/Places"
import Saved from "./pages/Saved"
import Search from "./pages/Search"
import Write from "./pages/Write"
import WriteReview from "./pages/WriteReview"
import WritePlaceReview from "./pages/WritePlaceReview"
import type { Page } from "./types"
import { takeWithdrawn } from "./data/account"

// Page 이름 -> 주소(URL) 대응표. 페이지가 늘면 여기에 한 줄 추가
const paths: Record<Page, string> = {
  home: "/",
  feed: "/feed",
  reviews: "/reviews",
  places: "/places",
  placeWrite: "/places/write",
  write: "/write",
  profile: "/profile",
  saved: "/saved",
  myPosts: "/my-posts",
  admin: "/admin",
}

async function loadDetail(postId: string | undefined, fallback: string) {
  const post = await fetchPost(postId)
  if (!post) throw redirect(fallback)

  const [comments, myProfile] = await Promise.all([
    fetchComments(post.id),
    fetchMyProfile(),
  ])
  return { post, comments, myProfile }
}

function detailLoader({ params }: LoaderFunctionArgs) {
  return loadDetail(params.postId, paths.feed)
}

async function reviewDetailLoader({ params }: LoaderFunctionArgs) {
  const data = await loadDetail(params.postId, paths.reviews)
  if (!data.post.resolution) throw redirect(paths.reviews)
  return data
}

// 글쓴이만 수정 페이지와 후기 작성 페이지에 들어올 수 있음
async function ownPostLoader({ params }: LoaderFunctionArgs) {
  const post = await fetchPost(params.postId)
  if (!post) throw redirect(paths.feed)
  if (!post.isMine) throw redirect(`${paths.feed}/${post.id}`)
  return post
}

// 로그인하지 않으면 글쓰기 화면에 들어올 수 없음
async function writeLoader() {
  if (!(await isSignedIn())) throw redirect(paths.home)
  return null
}

async function searchLoader({ request }: LoaderFunctionArgs) {
  const url = new URL(request.url)
  const query = url.searchParams.get("q")?.trim() ?? ""
  if (!query) throw redirect(paths.home)

  const posts = await searchPosts(query)
  // Hot 주제를 눌러 들어온 검색은 순위가 저절로 굳어지지 않게 집계에서 제외
  if (posts.length > 0 && !url.searchParams.has("hot")) recordSearch(query)
  return { query, posts }
}

async function adminLoader() {
  if (!(await fetchIsAdmin())) throw redirect(paths.home)
  // 문의함 테이블(009_inquiries.sql)이 아직 없어도 Hot 주제 관리는 열리게
  // 숨긴 글·삭제 기록은 021_post_moderation.sql을 실행하기 전이면 빈 목록
  const [terms, inquiries, hiddenPosts, deletionLogs] = await Promise.all([
    fetchAdminTerms(),
    fetchInquiries().catch(() => []),
    fetchHiddenPosts().catch(() => []),
    fetchDeletionLogs().catch(() => []),
  ])
  return { terms, inquiries, hiddenPosts, deletionLogs }
}

// 저장한 장소의 별점·후기 수를 보여주려고 장소 후기도 같이 불러옴 (못 불러와도 글 목록은 열리게)
async function savedLoader() {
  const [posts, places, placeReviews, signedIn] = await Promise.all([
    fetchSavedPosts(),
    fetchSavedPlaces(),
    fetchPlaceReviews().catch(() => []),
    isSignedIn(),
  ])
  return { posts, places, placeReviews, signedIn }
}

async function myPostsLoader() {
  const [posts, placeReviews, signedIn] = await Promise.all([
    fetchMyPosts(),
    fetchMyPlaceReviews().catch(() => []),
    isSignedIn(),
  ])
  return { posts, placeReviews, signedIn }
}

async function placesLoader() {
  const [reviews, savedPlaces] = await Promise.all([
    fetchPlaceReviews(),
    fetchSavedPlaces(),
  ])
  return { reviews, savedPlaceIds: savedPlaces.map((place) => place.id) }
}

// 브라우저 탭 제목. 제목을 안 넘기면(홈) 사이트 기본 제목을 씀
const SITE_NAME = "연애해방"
function usePageTitle(title?: string) {
  useEffect(() => {
    document.title = title
      ? `${title} | ${SITE_NAME}`
      : `${SITE_NAME} | 연애 고민, 함께 답을 찾는 곳`
  }, [title])
}

function usePageNavigation() {
  const navigate = useNavigate()
  const promptLogin = usePromptLogin()
  return async (page: Page) => {
    if ((page === "write" || page === "placeWrite") && !(await isSignedIn())) {
      promptLogin(
        page === "write" ? "로그인 후 글을 쓸 수 있어요" : "로그인 후 장소 후기를 쓸 수 있어요",
        paths[page],
      )
      return
    }
    navigate(paths[page])
  }
}

function useOpenPost(basePath: string) {
  const navigate = useNavigate()
  return (post: { id: number }) => navigate(`${basePath}/${post.id}`)
}

function RootLayout() {
  const navigate = useNavigate()
  const [loginPrompt, setLoginPrompt] = useState<{
    notice: string
    next?: string
  } | null>(null)

  const [toast, setToast] = useState<{ id: number; message: string } | null>(
    null,
  )
  const toastTimer = useRef<number | undefined>(undefined)

  // 사이트 확인 창 (useConfirm으로 어느 페이지에서나 띄움)
  // usePromptReason으로 띄우면 이유 입력칸이 있는 창 (확인하면 적은 이유, 취소하면 null)
  const [confirmRequest, setConfirmRequest] = useState<
    (PromptOptions & { resolve: (reason: string | null) => void }) | null
  >(null)
  const confirm = useCallback(
    (options: ConfirmOptions) =>
      new Promise<boolean>((resolve) =>
        setConfirmRequest({ ...options, resolve: (reason) => resolve(reason !== null) }),
      ),
    [],
  )
  const promptReason = useCallback(
    (options: PromptOptions) =>
      new Promise<string | null>((resolve) =>
        setConfirmRequest({ ...options, placeholder: options.placeholder ?? "", resolve }),
      ),
    [],
  )
  const answerConfirm = useCallback(
    (reason: string | null) => {
      confirmRequest?.resolve(reason)
      setConfirmRequest(null)
    },
    [confirmRequest],
  )
  const cancelConfirm = useCallback(() => answerConfirm(null), [answerConfirm])

  // 로그아웃하면 화면 가운데에 잠깐 안내를 띄움 (관리자 화면처럼 페이지가 바뀌어도 유지)
  const [logoutNotice, setLogoutNotice] = useState(0)
  // 회원 탈퇴로 로그아웃된 경우 안내 문구를 바꿈
  const [withdrawNotice, setWithdrawNotice] = useState(false)
  // 비밀번호 재설정 메일의 링크로 들어오면 새 비밀번호 창을 띄움
  const [recovering, setRecovering] = useState(passwordRecoveryPending)
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        setWithdrawNotice(takeWithdrawn())
        setLogoutNotice(Date.now())
      }
      if (event === "PASSWORD_RECOVERY") setRecovering(true)
    })
    return () => data.subscription.unsubscribe()
  }, [])
  useEffect(() => {
    if (!logoutNotice) return
    const timer = window.setTimeout(() => setLogoutNotice(0), 1900)
    return () => window.clearTimeout(timer)
  }, [logoutNotice])

  const showToast = useCallback((message: string) => {
    window.clearTimeout(toastTimer.current)
    setToast({ id: Date.now(), message })
    toastTimer.current = window.setTimeout(() => setToast(null), 2400)
  }, [])

  // 팝업에서 로그인까지 마치면 원래 하려던 화면으로 이동
  async function closeLoginPrompt() {
    const next = loginPrompt?.next
    setLoginPrompt(null)
    if (next && (await isSignedIn())) navigate(next)
  }

  return (
    <LoginPromptContext value={(notice, next) => setLoginPrompt({ notice, next })}>
      <ToastContext value={showToast}>
      <ConfirmContext value={confirm}>
      <PromptReasonContext value={promptReason}>
        <Outlet />
        <ScrollRestoration />
        {loginPrompt && (
          <LoginModal notice={loginPrompt.notice} onClose={closeLoginPrompt} />
        )}
        {recovering && (
          <ResetPasswordModal
            onClose={() => {
              passwordRecoveryPending = false
              setRecovering(false)
            }}
          />
        )}
        {toast && (
          <div className="save-toast" key={toast.id} role="status">
            <Icon name="bookmark" size={18} /> {toast.message}
          </div>
        )}
        {logoutNotice > 0 && (
          <div
            className="logout-notice"
            key={logoutNotice}
            role="status"
            onClick={() => setLogoutNotice(0)}
          >
            <div className="logout-card">
              <span className="brand-mark">
                <Icon name="heart" size={22} />
              </span>
              <strong>{withdrawNotice ? "탈퇴가 완료되었어요" : "로그아웃 되었습니다"}</strong>
              <p>{withdrawNotice ? "그동안 함께해줘서 고마워요" : "다음에 또 만나요"}</p>
            </div>
          </div>
        )}
        {confirmRequest && (
          <ConfirmDialog
            title={confirmRequest.title}
            message={confirmRequest.message}
            confirmLabel={confirmRequest.confirmLabel}
            checkLabel={confirmRequest.checkLabel}
            reasonPlaceholder={confirmRequest.placeholder}
            onCancel={cancelConfirm}
            onConfirm={(reason) => answerConfirm(reason)}
          />
        )}
      </PromptReasonContext>
      </ConfirmContext>
      </ToastContext>
    </LoginPromptContext>
  )
}

function RouteLoading() {
  return (
    <div className="route-loading" role="status" aria-live="polite">
      <span className="brand-mark is-beating">
        <Icon name="heart" size={26} />
      </span>
      <p>
        불러오는 중이에요
        <span className="loading-dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      </p>
    </div>
  )
}

// 불러오기에 실패했을 때: 불러오는 중 화면과 같은 모양
function RouteError() {
  return (
    <div className="route-loading route-error" role="alert">
      <span className="brand-mark">
        <Icon name="heart" size={26} />
      </span>
      <div className="route-error-text">
        <strong>이야기를 불러오지 못했어요</strong>
        <p>인터넷 연결을 확인하고 다시 시도해 주세요.</p>
      </div>
      <div className="route-error-actions">
        <button
          className="route-error-home"
          onClick={() => window.location.assign("/")}
        >
          홈으로
        </button>
        <button
          className="primary-button small"
          onClick={() => window.location.reload()}
        >
          다시 시도
        </button>
      </div>
    </div>
  )
}

// 홈: 고민글 + 해방 장소 인기 장소 (장소를 못 불러와도 홈은 열리게)
async function homeLoader() {
  const [posts, placeReviews] = await Promise.all([
    fetchPosts(),
    fetchPlaceReviews().catch(() => []),
  ])
  return { posts, placeReviews }
}

function HomeRoute() {
  usePageTitle()
  return (
    <Home
      {...useLoaderData<typeof homeLoader>()}
      onNavigate={usePageNavigation()}
      onSelectReview={useOpenPost(paths.reviews)}
      onSelectPost={useOpenPost(paths.feed)}
    />
  )
}

function FeedRoute() {
  usePageTitle("고민 피드")
  return (
    <Feed
      posts={useLoaderData<typeof fetchPosts>()}
      onNavigate={usePageNavigation()}
      onSelectPost={useOpenPost(paths.feed)}
    />
  )
}

function ReviewsRoute() {
  usePageTitle("해결 후기")
  return (
    <FeedReviews
      posts={useLoaderData<typeof fetchPosts>()}
      onNavigate={usePageNavigation()}
      onSelectPost={useOpenPost(paths.reviews)}
    />
  )
}

function DetailRoute() {
  const data = useLoaderData<typeof detailLoader>()
  usePageTitle(data.post.title)
  return <Detail {...data} onNavigate={usePageNavigation()} />
}

function ReviewDetailRoute() {
  const data = useLoaderData<typeof reviewDetailLoader>()
  usePageTitle(`${data.post.title} - 해결 후기`)
  return <DetailwithReview {...data} onNavigate={usePageNavigation()} />
}

function WriteRoute() {
  usePageTitle("고민 나누기")
  return <Write onNavigate={usePageNavigation()} />
}

function EditPostRoute() {
  const post = useLoaderData<typeof ownPostLoader>()
  usePageTitle("글 수정")
  return <Write key={post.id} post={post} onNavigate={usePageNavigation()} />
}

function WriteReviewRoute() {
  const post = useLoaderData<typeof ownPostLoader>()
  usePageTitle("후기 쓰기")
  return (
    <WriteReview key={post.id} post={post} onNavigate={usePageNavigation()} />
  )
}

function ProfileRoute() {
  usePageTitle("프로필 설정")
  const profile = useLoaderData<typeof fetchMyProfile>()
  // 로그인 상태가 바뀌면 입력값을 새 프로필로 다시 채움
  return (
    <Profile
      key={profile ? "member" : "guest"}
      profile={profile}
      onNavigate={usePageNavigation()}
    />
  )
}

function AdminRoute() {
  usePageTitle("관리자 페이지")
  const { terms, inquiries, hiddenPosts, deletionLogs } = useLoaderData<typeof adminLoader>()
  return (
    <Admin
      terms={terms}
      inquiries={inquiries}
      hiddenPosts={hiddenPosts}
      deletionLogs={deletionLogs}
      onNavigate={usePageNavigation()}
    />
  )
}

function SearchRoute() {
  const data = useLoaderData<typeof searchLoader>()
  usePageTitle(`‘${data.query}’ 검색 결과`)
  const openPost = useOpenPost(paths.feed)
  const openReview = useOpenPost(paths.reviews)
  return (
    <Search
      {...data}
      onNavigate={usePageNavigation()}
      onSelectPost={(post) =>
        post.resolution ? openReview(post) : openPost(post)
      }
    />
  )
}

function PlacesRoute() {
  usePageTitle("해방 장소")
  return (
    <Places
      {...useLoaderData<typeof placesLoader>()}
      onNavigate={usePageNavigation()}
    />
  )
}

function PlaceWriteRoute() {
  usePageTitle("장소 후기 쓰기")
  return <WritePlaceReview onNavigate={usePageNavigation()} />
}

function MyPostsRoute() {
  usePageTitle("내가 쓴 글")
  return (
    <MyPosts
      {...useLoaderData<typeof myPostsLoader>()}
      onNavigate={usePageNavigation()}
      onSelectPost={useOpenPost(paths.feed)}
    />
  )
}

function SavedRoute() {
  usePageTitle("저장 목록")
  return (
    <Saved
      {...useLoaderData<typeof savedLoader>()}
      onNavigate={usePageNavigation()}
      onSelectPost={useOpenPost(paths.feed)}
    />
  )
}

const router = createBrowserRouter([
  {
    Component: RootLayout,
    HydrateFallback: RouteLoading,
    ErrorBoundary: RouteError,
    children: [
      { path: paths.home, loader: homeLoader, Component: HomeRoute },
      { path: paths.feed, loader: fetchPosts, Component: FeedRoute },
      {
        path: `${paths.feed}/:postId`,
        loader: detailLoader,
        Component: DetailRoute,
      },
      {
        path: `${paths.feed}/:postId/review`,
        loader: ownPostLoader,
        Component: WriteReviewRoute,
      },
      { path: paths.reviews, loader: fetchPosts, Component: ReviewsRoute },
      {
        path: `${paths.reviews}/:postId`,
        loader: reviewDetailLoader,
        Component: ReviewDetailRoute,
      },
      { path: paths.places, loader: placesLoader, Component: PlacesRoute },
      {
        path: paths.placeWrite,
        loader: writeLoader,
        Component: PlaceWriteRoute,
      },
      { path: paths.write, loader: writeLoader, Component: WriteRoute },
      {
        path: `${paths.write}/:postId`,
        loader: ownPostLoader,
        Component: EditPostRoute,
      },
      {
        path: paths.profile,
        loader: fetchMyProfile,
        Component: ProfileRoute,
      },
      { path: paths.saved, loader: savedLoader, Component: SavedRoute },
      { path: "/search", loader: searchLoader, Component: SearchRoute },
      { path: paths.admin, loader: adminLoader, Component: AdminRoute },
      {
        path: paths.myPosts,
        loader: myPostsLoader,
        Component: MyPostsRoute,
      },
      { path: "*", element: <Navigate to={paths.home} replace /> },
    ],
  },
])

// 화면이 뜨기 전에 재설정 링크 처리가 끝나도 놓치지 않도록 기억해 둠
let passwordRecoveryPending = false

// 로그인/로그아웃하면 "내 글" 표시가 달라지므로 화면 데이터를 다시 불러옴
let currentUserId: string | undefined
supabase.auth.onAuthStateChange((event, session) => {
  if (event === "PASSWORD_RECOVERY") passwordRecoveryPending = true
  const nextUserId = session?.user.id
  if (event !== "INITIAL_SESSION" && nextUserId !== currentUserId) {
    window.setTimeout(() => router.revalidate(), 0)
  }
  currentUserId = nextUserId
})

export default function AppRoutes() {
  return <RouterProvider router={router} />
}
