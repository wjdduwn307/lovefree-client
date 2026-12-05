import { useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from "react"
import { useNavigate } from "react-router"
import { isSignedIn, type FeedPost } from "../data/feedPosts"
import {
  distanceMeters,
  formatDistance,
  summarizePlaces,
  type LatLng,
  type PlaceReview,
} from "../data/places"
import { getMyLocation } from "../lib/kakao"
import { displayRelationship } from "../lib/relationship"
import { supabase } from "../lib/supabase"
import { useIsAdmin } from "../lib/useIsAdmin"
import { useSession } from "../lib/useSession"
import { useConfirm } from "../lib/confirm"
import { usePromptLogin } from "../lib/loginPrompt"
import LoginModal from "./LoginModal"
import TermsSheet, { type TermsKind } from "./Terms"
import InquiryModal from "./InquiryModal"
import CategoryIcon from "./CategoryIcon"
import LikeButton from "./LikeButton"
import SaveButton from "./SaveButton"
import SearchOverlay from "./SearchOverlay"
import type { ActivePage, Page } from "../types"

type IconName = "arrow" | "bookmark" | "chat" | "heart" | "home" | "map" | "pen" | "search" | "sparkle" | "user"

export function Icon({
  name,
  size = 20,
  filled = false,
}: {
  name: IconName
  size?: number
  filled?: boolean
}) {
  const paths: Record<IconName, ReactNode> = {
    arrow: <path d="M5 12h14m-5-5 5 5-5 5" />,
    bookmark: (
      <path d="M6 4.8A1.8 1.8 0 0 1 7.8 3h8.4A1.8 1.8 0 0 1 18 4.8V21l-6-3.8L6 21Z" />
    ),
    chat: (
      <path d="M20 14a4 4 0 0 1-4 4H9l-5 3v-5.5A7 7 0 0 1 3 12V8a4 4 0 0 1 4-4h9a4 4 0 0 1 4 4Z" />
    ),
    heart: (
      <path d="M20.8 5.8a5.4 5.4 0 0 0-7.6 0L12 7l-1.2-1.2a5.4 5.4 0 1 0-7.6 7.6L12 22l8.8-8.6a5.4 5.4 0 0 0 0-7.6Z" />
    ),
    home: (
      <>
        <path d="m3 11 9-8 9 8" />
        <path d="M5 10v10h14V10M9 20v-6h6v6" />
      </>
    ),
    map: (
      <>
        <path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3Z" />
        <path d="M9 3v15m6-12v15" />
      </>
    ),
    pen: (
      <>
        <path d="m4 20 4.3-1 10.9-11a2.1 2.1 0 0 0-3-3L5.3 16Z" />
        <path d="m14.8 6.6 3 3" />
      </>
    ),
    search: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-4-4" />
      </>
    ),
    sparkle: (
      <>
        <path d="m12 3 1.2 4.2L17 9l-3.8 1.8L12 15l-1.2-4.2L7 9l3.8-1.8Z" />
        <path d="m19 15 .6 2.4L22 18l-2.4.6L19 21l-.6-2.4L16 18l2.4-.6Z" />
      </>
    ),
    user: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21a8 8 0 0 1 16 0" />
      </>
    ),
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  )
}

function Logo({ inverse = false }: { inverse?: boolean }) {
  return (
    <div className={`logo ${inverse ? "logo-inverse" : ""}`}>
      <span className="logo-mark">
        <Icon name="heart" size={17} />
      </span>
      <span>연애해방</span>
    </div>
  )
}

// highlight: 글쓴 해방이처럼 강조할 이름이면 핫핑크로 표시
export function AuthorName({
  admin,
  name,
  highlight = false,
  left = false,
}: {
  admin: boolean
  name: string
  highlight?: boolean
  // 탈퇴한 사람이 쓴 글·댓글·후기
  left?: boolean
}) {
  if (left) return <strong className="left-name">떠난 해방이</strong>
  if (admin) return <strong className="admin-name">관리자 해방이</strong>
  return <strong className={highlight ? "author-name" : undefined}>{name}</strong>
}

export function Header({
  active = "home",
  onNavigate,
}: {
  active?: ActivePage
  onNavigate?: (page: Page) => void
}) {
  const session = useSession()
  const [showLogin, setShowLogin] = useState(false)
  const confirm = useConfirm()
  const [searchOpen, setSearchOpen] = useState(false)
  const isAdmin = useIsAdmin()
  const enterCafe = useEnterCafe()

  // <a href="#..."> 의 기본 동작(주소 변경)을 막고, 화면 전환 함수만 실행
  const go = (page: Page) => (event: MouseEvent) => {
    event.preventDefault()
    onNavigate?.(page)
  }

  return (
    <>
      <header className="site-header">
        <button
          className="logo-button"
          onClick={() => onNavigate?.("home")}
          aria-label="홈으로 이동"
        >
          <Logo />
        </button>
        <nav className="desktop-nav" aria-label="주요 메뉴">
          <a
            className={active === "home" ? "nav-active" : ""}
            href="#feed"
            onClick={go("home")}
          >
            홈
          </a>
          <a
            className={
              active === "feed" || active === "detail" ? "nav-active" : ""
            }
            href="#stories"
            onClick={go("feed")}
          >
            고민 피드
          </a>
          <a
            className={active === "reviews" ? "nav-active" : ""}
            href="#reviews"
            onClick={go("reviews")}
          >
            해결 후기
          </a>
          <a
            className={active === "places" ? "nav-active" : ""}
            href="/places"
            onClick={go("places")}
          >
            해방 장소
          </a>
          <button
            className="icon-button header-cafe"
            aria-label="연애해방 cafe 입장"
            title="연애해방 cafe 입장"
            onClick={enterCafe}
          >
            <img src="/home/cafe-icon.svg" alt="" />
          </button>
        </nav>
        <div className="header-actions">
          {/* 메뉴 줄이 숨겨지는 좁은 화면(900px 이하)에서만 보이는 카페 아이콘 */}
          <button
            className="icon-button header-cafe header-cafe-mobile"
            aria-label="연애해방 cafe 입장"
            title="연애해방 cafe 입장"
            onClick={enterCafe}
          >
            <img src="/home/cafe-icon.svg" alt="" />
          </button>
          <div className="header-search">
            <button
              className="icon-button"
              aria-label="검색"
              onClick={() => setSearchOpen(true)}
            >
              <Icon name="search" />
            </button>
          </div>
          {searchOpen && <SearchOverlay onClose={() => setSearchOpen(false)} />}
          {session && (
            <button
              className="icon-button"
              aria-label="내 정보"
              onClick={() => onNavigate?.("profile")}
            >
              <Icon name="user" />
            </button>
          )}
          {isAdmin && (
            <button
              className="login-button admin-button"
              onClick={() => onNavigate?.("admin")}
            >
              관리자
            </button>
          )}
          <button
            className="login-button"
            onClick={
              session
                ? async () => {
                    const ok = await confirm({
                      title: "로그아웃할까요?",
                      confirmLabel: "로그아웃",
                    })
                    if (ok) await supabase.auth.signOut()
                  }
                : () => setShowLogin(true)
            }
          >
            {session ? "로그아웃" : "로그인"}
          </button>
          <button
            className="primary-button small"
            onClick={() => onNavigate?.("write")}
          >
            <Icon name="pen" size={17} /> 고민 나누기
          </button>
        </div>
      </header>
      {showLogin && <LoginModal onClose={() => setShowLogin(false)} />}

    </>
  )
}

const storyTones = ["coral", "blue", "violet"]

function preview(text: string) {
  const line = text.replace(/\s+/g, " ").trim()
  return line.length > 90 ? `${line.slice(0, 90)}…` : line
}

function StoryCard({
  story,
  compact = false,
  onSelect,
}: {
  story: FeedPost
  compact?: boolean
  onSelect?: (post: { id: number }) => void
}) {
  const relationship = displayRelationship(story.relationship)
  return (
    <article
      className={`story-card ${compact ? "story-compact" : ""}`}
      tabIndex={0}
      onClick={(event) => {
        // 카드 안의 좋아요, 저장 버튼을 누를 때는 이동하지 않음
        if (!(event.target as HTMLElement).closest("button")) onSelect?.(story)
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter" && event.target === event.currentTarget) {
          onSelect?.(story)
        }
      }}
    >
      <div className="story-meta">
        <span
          className={`avatar avatar-${storyTones[story.id % storyTones.length]}${story.authorLeft ? " author-left" : ""}`}
          aria-hidden="true"
        />
        <div>
          <AuthorName admin={story.isAdminAuthor} name="익명의 해방이" left={story.authorLeft} />
          <span>
            {/* 글쓴이가 프로필에 설정한 관계 상태·기간 (글 쓸 때 기준) */}
            {relationship && (
              <>
                <b>{relationship}</b> ·{" "}
              </>
            )}
            {story.time}
          </span>
        </div>
      </div>
      <h3>{story.title}</h3>
      <p>{preview(story.body)}</p>
      <div className="story-stats">
        <LikeButton post={story} className="like-button" />
        <span>
          <Icon name="chat" size={17} /> {story.comments}
        </span>
        <SaveButton post={story} />
      </div>
    </article>
  )
}


export function MobileNav({
  active = "home",
  onNavigate,
}: {
  active?: ActivePage
  onNavigate?: (page: Page) => void
}) {
  const go = (page: Page) => (event: MouseEvent) => {
    event.preventDefault()
    onNavigate?.(page)
  }

  return (
    <nav className="mobile-nav" aria-label="모바일 메뉴">
      <a
        className={active === "home" ? "active" : ""}
        href="#feed"
        onClick={go("home")}
      >
        <Icon name="home" />
        <span>홈</span>
      </a>
      <a
        className={active === "feed" || active === "detail" ? "active" : ""}
        href="#stories"
        onClick={go("feed")}
      >
        <Icon name="chat" />
        <span>고민</span>
      </a>
      <button
        className={active === "write" ? "active" : ""}
        aria-label="글쓰기"
        onClick={() => onNavigate?.("write")}
      >
        <Icon name="pen" />
      </button>
      <a
        className={active === "places" ? "active" : ""}
        href="/places"
        onClick={go("places")}
      >
        <Icon name="map" />
        <span>장소</span>
      </a>
      <a
        className={active === "profile" ? "active" : ""}
        href="#profile"
        onClick={go("profile")}
      >
        <Icon name="user" />
        <span>내 정보</span>
      </a>
    </nav>
  )
}

// 연애해방 카페(3D 실시간 대화 공간). 별도 Vercel 프로젝트(lovefree-cafe)를
// vercel.json에서 이 사이트의 /cafe/ 주소로 연결해, 로그인 정보를 그대로 함께 씀
const CAFE_URL = "/cafe/"
const SLIDE_INTERVAL = 6000

function CafeSlide({ onEnter }: { onEnter: () => void }) {
  const label = (
    <>
      입장하기 <Icon name="arrow" size={18} />
    </>
  )
  return (
    <section className="hero-cafe" aria-label="연애해방 카페">
      <img
        className="hero-cafe-bg"
        src="/home/cafe-hero.jpg"
        alt=""
        draggable={false}
      />
      <div className="hero-cafe-scrim" />
      <div className="hero-cafe-copy">
        <span className="hero-cafe-live">
          <i aria-hidden="true" /> LIVE CAFE
        </span>
        <h1>
          연애해방 <em>cafe</em>
          <span className="hero-cafe-cup" aria-hidden="true">
            {"\u2615\uFE0E"}
          </span>
        </h1>
        <p>실시간으로 해방이들과 해방's talk</p>
        <button className="hero-cafe-button" onClick={onEnter}>
          {label}
        </button>
      </div>
    </section>
  )
}

// 고민 글을 쓴 사람이 해결 후기를 남기도록 권하는 슬라이드
function ReviewSlide({ onNavigate }: { onNavigate?: (page: Page) => void }) {
  const promptLogin = usePromptLogin()
  async function writeReview() {
    if (!(await isSignedIn())) {
      promptLogin("로그인 후 내 글에 후기를 남길 수 있어요")
      return
    }
    onNavigate?.("myPosts")
  }
  return (
    <section className="hero-review" aria-label="해결 후기 남기기">
      <div className="soft-shape shape-one" />
      <div className="hero-review-copy">
        <span className="eyebrow">HAPPY ENDING</span>
        <h1>
          그 고민,{" "}
          <br />
          <em>어떻게 됐나요?</em>
        </h1>
        <p>
          고민이 풀렸다면 후기를 남겨주세요.
          <br className="desktop-only" /> 같은 고민 속 해방이에게 가장 따뜻한
          답이 돼요.
        </p>
        <div className="hero-review-buttons">
          <button className="primary-button" onClick={writeReview}>
            내 글에 후기 남기기 <Icon name="arrow" />
          </button>
          <button
            className="hero-review-link"
            onClick={() => onNavigate?.("reviews")}
          >
            다른 후기 구경하기
          </button>
        </div>
      </div>
      <div className="hero-review-visual" aria-hidden="true">
        <div className="hero-review-card is-before">
          <div className="hero-review-card-top">
            <span className="hero-review-tag">연애 중 고민</span>
            <time>3주 전</time>
          </div>
          <strong>연락이 점점 줄어서 서운한데, 말해도 될까요?</strong>
          <p>
            요즘 답장이 늦어지고 먼저 연락하는 것도 늘 저예요. 서운하다고
            말하면 집착처럼 보일까 봐 고민돼요.
          </p>
          <div className="hero-review-stats">
            <span>
              <Icon name="heart" size={13} /> 공감 48
            </span>
            <span>
              <Icon name="chat" size={13} /> 따뜻한 댓글 12
            </span>
          </div>
        </div>
        <span className="hero-review-line">
          <i />
          <em>이 고민을 나눈 뒤</em>
          <b />
        </span>
        <div className="hero-review-card is-after">
          <div className="hero-review-card-top">
            <span className="resolved-badge">
              <Icon name="sparkle" size={14} /> 해결했어요
            </span>
            <time>2주 만에</time>
          </div>
          <strong>솔직하게 말했더니 오히려 더 가까워졌어요</strong>
          <p className="hero-review-body">
            댓글에서 용기를 얻어 서운했던 마음을 차분히 말해봤어요. 바빠서
            그랬다며 먼저 미안하다고 하더라고요.
          </p>
          <p className="hero-review-tip">
            <b>한 줄 해결 Tip</b> 서운함은 쌓기 전에, 비난 말고 내 마음으로
            말하기
          </p>
        </div>
      </div>
    </section>
  )
}

// 로그인한 사람만 입장. 안 했으면 로그인 창을 띄움 (로그인 후엔 홈으로 돌아옴)
function useEnterCafe() {
  const promptLogin = usePromptLogin()
  return async () => {
    if (!(await isSignedIn())) {
      promptLogin("로그인 후 카페에 입장할 수 있어요")
      return
    }
    // 카페는 이 사이트(React 라우터) 밖의 앱이라 페이지를 새로 불러옴
    window.location.assign(CAFE_URL)
  }
}

// 홈 아래쪽 카페 배너
function CafeBanner() {
  const enterCafe = useEnterCafe()
  return (
    <section className="cafe-banner-wrap" aria-label="연애해방 카페 입장">
      <button className="cafe-banner" onClick={enterCafe}>
        <img className="cafe-banner-bg" src="/home/cafe-hero.jpg" alt="" draggable={false} />
        <span className="cafe-banner-scrim" />
        <span className="cafe-banner-icon">
          <img src="/home/cafe-icon.svg" alt="" />
        </span>
        <span className="cafe-banner-copy">
          <span className="hero-cafe-live">
            <i aria-hidden="true" /> LIVE CAFE
          </span>
          <strong>
            연애해방 <em>cafe</em>에서 지금 이야기해요
          </strong>
          <span>3D 카페에 앉아 해방이들과 실시간으로 고민을 나눠요</span>
        </span>
        <span className="cafe-banner-button">
          입장하기 <Icon name="arrow" size={17} />
        </span>
      </button>
    </section>
  )
}

// 홈 상단 슬라이드: 1) 카페 입장 2) 기존 소개 화면(children)
function HeroCarousel({
  children,
  onNavigate,
}: {
  children: ReactNode
  onNavigate?: (page: Page) => void
}) {
  const enterCafe = useEnterCafe()
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const touchStart = useRef<number | null>(null)

  const slides = [
    <CafeSlide key="cafe" onEnter={enterCafe} />,
    <ReviewSlide key="review" onNavigate={onNavigate} />,
    <div key="intro" className="hero-slide-intro">
      {children}
    </div>,
  ]
  const count = slides.length

  useEffect(() => {
    if (paused) return
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const timer = window.setTimeout(
      () => setIndex((i) => (i + 1) % count),
      SLIDE_INTERVAL,
    )
    return () => window.clearTimeout(timer)
  }, [index, paused, count])

  function onTouchEnd(x: number) {
    if (touchStart.current === null) return
    const dx = x - touchStart.current
    touchStart.current = null
    if (Math.abs(dx) < 40) return
    setIndex((i) => (i + (dx < 0 ? 1 : count - 1)) % count)
  }

  // 트랙패드 두 손가락 가로 스와이프로 넘기기.
  // 한 번 쓸어넘기면 관성 스크롤이 끝날 때까지 잠가서 한 장씩만 넘어가게 함
  const carouselRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = carouselRef.current
    if (!el) return
    let travelled = 0
    let locked = false
    let idleTimer: number | undefined

    function onWheel(e: WheelEvent) {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return // 세로 스크롤은 그대로
      e.preventDefault() // 브라우저 '뒤로 가기' 제스처 방지
      window.clearTimeout(idleTimer)
      idleTimer = window.setTimeout(() => {
        locked = false
        travelled = 0
      }, 220)
      if (locked) return
      travelled += e.deltaX
      if (Math.abs(travelled) < 45) return
      const step = travelled > 0 ? 1 : count - 1
      setIndex((i) => (i + step) % count)
      locked = true
    }

    el.addEventListener("wheel", onWheel, { passive: false })
    return () => {
      el.removeEventListener("wheel", onWheel)
      window.clearTimeout(idleTimer)
    }
  }, [count])

  return (
    <div
      ref={carouselRef}
      className="hero-carousel"
      aria-roledescription="carousel"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onTouchStart={(e) => (touchStart.current = e.touches[0].clientX)}
      onTouchEnd={(e) => onTouchEnd(e.changedTouches[0].clientX)}
    >
      <div
        className="hero-carousel-track"
        style={{ transform: `translateX(-${index * 100}%)` }}
      >
        {slides.map((slide, i) => (
          <div
            className="hero-carousel-slide"
            key={slide.key}
            aria-roledescription="slide"
            aria-label={`${i + 1} / ${count}`}
            aria-hidden={i !== index}
            inert={i !== index}
          >
            {slide}
          </div>
        ))}
      </div>
      {/* 데스크톱에서 마우스를 올렸을 때만 보이는 이전/다음 화살표 (모바일은 스와이프) */}
      <button
        className={`hero-carousel-arrow is-prev ${index === 0 ? "on-dark" : ""}`}
        aria-label="이전 화면"
        onClick={() => setIndex((i) => (i + count - 1) % count)}
      >
        <Icon name="arrow" size={22} />
      </button>
      <button
        className={`hero-carousel-arrow is-next ${index === 0 ? "on-dark" : ""}`}
        aria-label="다음 화면"
        onClick={() => setIndex((i) => (i + 1) % count)}
      >
        <Icon name="arrow" size={22} />
      </button>
      <div
        className={`hero-carousel-dots ${index === 0 ? "on-dark" : ""}`}
        role="tablist"
      >
        {slides.map((slide, i) => (
          <button
            key={slide.key}
            role="tab"
            aria-selected={i === index}
            aria-label={`${i + 1}번째 화면 보기`}
            className={i === index ? "active" : ""}
            onClick={() => setIndex(i)}
          />
        ))}
      </div>
    </div>
  )
}

// 홈 오른쪽: 해방 장소의 실제 인기 장소 (위치를 이미 허용한 사람만 내 근처 순 + 거리 표시, 홈에서는 권한을 새로 묻지 않음)
function HomePlaces({
  reviews,
  onNavigate,
}: {
  reviews: PlaceReview[]
  onNavigate?: (page: Page) => void
}) {
  const navigate = useNavigate()
  const [myLocation, setMyLocation] = useState<LatLng | null>(null)
  useEffect(() => {
    navigator.permissions
      ?.query({ name: "geolocation" })
      .then((status) => {
        if (status.state === "granted") return getMyLocation().then(setMyLocation)
      })
      .catch(() => {})
  }, [])

  const top = useMemo(() => {
    const places = summarizePlaces(reviews)
    const score = (place: (typeof places)[number]) =>
      place.reviewCount * 2 + place.rating -
      (myLocation ? distanceMeters(myLocation, place) / 2000 : 0)
    return places.sort((a, b) => score(b) - score(a)).slice(0, 3)
  }, [reviews, myLocation])
  const openPlace = (placeId: string) => navigate("/places", { state: { placeId } })
  // 최근 장소 후기 5개 (글이 있는 것만) → 카드로 넘겨 보기
  const recent = useMemo(
    () =>
      reviews
        .filter((review) => review.body.trim())
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 5),
    [reviews],
  )

  return (
    <aside className="b-place-column" id="places">
      <div className="b-place-heading">
        <div>
          <span className="section-kicker">PLACES, NEARBY</span>
          <h2>
            우리 가까이,
            <br />
            데이트하기 좋은 곳
          </h2>
        </div>
        <button className="b-place-more" onClick={() => onNavigate?.("places")}>
          해방 장소 지도 보기 <Icon name="arrow" size={14} />
        </button>
      </div>
      {recent.length > 0 ? (
        <PlaceReviewSlider
          reviews={recent}
          onOpen={(review) =>
            navigate("/places", {
              state: { placeId: review.place.id, reviewId: review.id },
            })
          }
        />
      ) : (
        // 후기가 아직 없으면 지도 그림 (어디를 눌러도 해방 장소 지도로)
        <button className="b-map" onClick={() => onNavigate?.("places")} aria-label="해방 장소 지도 보기">
          <div className="map-grid" />
          <span className="b-map-pin main-pin">
            <Icon name="heart" size={18} />
          </span>
          <span className="b-map-pin sub-pin">
            <Icon name="map" size={16} />
          </span>
        </button>
      )}
      <div className="b-place-list">
        {top.length === 0 ? (
          <button className="b-place-item" onClick={() => onNavigate?.("placeWrite")}>
            <span className="place-rank">
              <Icon name="pen" size={14} />
            </span>
            <span>
              <strong>장소 후기 쓰기</strong>
              <span>해방이들이 함께 만드는 데이트 지도</span>
            </span>
            <b />
            <Icon name="arrow" size={16} />
          </button>
        ) : (
          top.map((place, index) => (
            <button className="b-place-item has-thumb" key={place.id} onClick={() => openPlace(place.id)}>
              <span className="place-rank">0{index + 1}</span>
              <span className={`place-cat-thumb place-fallback-${place.category}`} aria-hidden="true">
                <CategoryIcon category={place.category} size={20} />
              </span>
              <span>
                <strong>{place.name}</strong>
                <span>{place.category} · ★ {place.rating.toFixed(1)}</span>
              </span>
              <b>
                {myLocation
                  ? formatDistance(distanceMeters(myLocation, place))
                  : `후기 ${place.reviewCount}`}
              </b>
              <Icon name="arrow" size={16} />
            </button>
          ))
        )}
      </div>
    </aside>
  )
}

// 홈 장소 박스: 최근 장소 후기를 한 장씩 손으로 넘겨 봄 (위 큰 슬라이드와 겹치지 않게 자동 넘김 없음)
function PlaceReviewSlider({
  reviews,
  onOpen,
}: {
  reviews: PlaceReview[]
  onOpen: (review: PlaceReview) => void
}) {
  const [index, setIndex] = useState(0)
  const count = reviews.length
  const go = (step: number) => setIndex((i) => (i + step + count) % count)
  const touchStart = useRef<number | null>(null)

  // 트랙패드 가로 스와이프 (한 번에 한 장)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || count < 2) return
    let travelled = 0
    let locked = false
    let idleTimer: number | undefined
    function onWheel(e: WheelEvent) {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return
      e.preventDefault()
      window.clearTimeout(idleTimer)
      idleTimer = window.setTimeout(() => {
        locked = false
        travelled = 0
      }, 220)
      if (locked) return
      travelled += e.deltaX
      if (Math.abs(travelled) < 45) return
      setIndex((i) => (i + (travelled > 0 ? 1 : count - 1)) % count)
      locked = true
    }
    el.addEventListener("wheel", onWheel, { passive: false })
    return () => {
      el.removeEventListener("wheel", onWheel)
      window.clearTimeout(idleTimer)
    }
  }, [count])

  return (
    <div
      ref={ref}
      className="place-review-slider"
      aria-roledescription="carousel"
      aria-label="최근 장소 후기"
      onTouchStart={(e) => (touchStart.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchStart.current === null) return
        const dx = e.changedTouches[0].clientX - touchStart.current
        touchStart.current = null
        if (Math.abs(dx) >= 40) go(dx < 0 ? 1 : -1)
      }}
    >
      <div
        className="place-review-track"
        style={{ transform: `translateX(-${index * 100}%)` }}
      >
        {reviews.map((review, i) => (
          <button
            key={review.id}
            className="place-review-slide"
            aria-hidden={i !== index}
            tabIndex={i === index ? 0 : -1}
            onClick={() => onOpen(review)}
          >
            {review.imageUrl ? (
              <img className="place-review-thumb" src={review.imageUrl} alt="" loading="lazy" />
            ) : (
              <span
                className={`place-review-thumb place-fallback-${review.place.category}`}
                aria-hidden="true"
              >
                <CategoryIcon category={review.place.category} size={28} />
              </span>
            )}
            <span className="place-review-body">
              <span className="place-review-top">
                <strong>{review.place.name}</strong>
                <em>★ {review.rating.toFixed(1)}</em>
              </span>
              <small>
                {review.place.category} · {review.time}
              </small>
              <q>{review.body}</q>
            </span>
          </button>
        ))}
      </div>
      {count > 1 && (
        <div className="place-review-controls">
          <button aria-label="이전 후기" onClick={() => go(-1)}>
            <Icon name="arrow" size={14} />
          </button>
          <span className="place-review-dots" aria-hidden="true">
            {reviews.map((review, i) => (
              <i key={review.id} className={i === index ? "active" : ""} />
            ))}
          </span>
          <button aria-label="다음 후기" onClick={() => go(1)}>
            <Icon name="arrow" size={14} />
          </button>
        </div>
      )}
    </div>
  )
}

// 화면에 보일 때마다 0부터 value까지 숫자가 올라감 (캐러셀에서 이 슬라이드로 넘어올 때도 다시 재생)
function CountUp({ value, duration = 1200 }: { value: number; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [shown, setShown] = useState(0)
  // 움직임 줄이기를 켠 사용자에게는 애니메이션 없이 바로 숫자를 보여줌
  const [still] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches)

  useEffect(() => {
    const el = ref.current
    if (!el || still) return
    let frame = 0
    const observer = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame)
      if (!entry.isIntersecting) return
      const start = performance.now()
      const step = (now: number) => {
        const t = Math.min(1, (now - start) / duration)
        setShown(Math.round(value * (1 - Math.pow(1 - t, 3))))
        if (t < 1) frame = requestAnimationFrame(step)
      }
      frame = requestAnimationFrame(step)
    }, { threshold: 0.6 })
    observer.observe(el)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [value, duration, still])

  return (
    <span ref={ref} className="count-up">
      {(still ? value : shown).toLocaleString()}
    </span>
  )
}

export default function Home({
  posts,
  placeReviews = [],
  onNavigate,
  onSelectReview,
  onSelectPost,
}: {
  posts: FeedPost[]
  placeReviews?: PlaceReview[]
  onNavigate?: (page: Page) => void
  onSelectReview?: (post: { id: number }) => void
  onSelectPost?: (post: { id: number }) => void
}) {
  const resolvedPosts = posts.filter((post) => post.resolution).slice(0, 3)
  // 사이트에서 오간 마음 = 고민글 + 댓글 + 공감 (서버 분리 때 /api/stats로 옮길 예정)
  const heartCount = posts.reduce((sum, post) => sum + 1 + post.comments + post.likes, 0)

  return (
    <div className="candidate-page page-b page-b-white">
      <Header onNavigate={onNavigate} />
      <main>
        <HeroCarousel onNavigate={onNavigate}>
        <section className="hero-b">
          <div className="soft-shape shape-one" />
          <div className="soft-shape shape-two" />
          <div className="hero-b-copy">
            <span className="eyebrow">LOVE, LIBERATED</span>
            <h1>
              우리의 사랑이
              <br />
              다시 <em>말랑해지도록.</em>
            </h1>
            <p>
              서툰 마음도 괜찮아요. 다른 시선과 따뜻한 대화로
              <br className="desktop-only" /> 우리만의 답을 함께 찾아가요.
            </p>
            <button
              className="primary-button"
              onClick={() => onNavigate?.("write")}
            >
              내 고민부터 꺼내보기 <Icon name="arrow" />
            </button>
          </div>
          <div className="hero-b-proof">
            <span className="mini-heart">
              <Icon name="heart" size={22} />
            </span>
            <div>
              <strong>
                <CountUp value={heartCount} />개의 마음
              </strong>
              <p>오늘도 따뜻한 답을 만났어요</p>
            </div>
          </div>
        </section>
        </HeroCarousel>

        <section className="b-content-section" id="feed">
          <div className="b-feed-column">
            <div className="section-heading">
              <div>
                <span className="section-kicker">REAL STORIES</span>
                <h2>지금 나누는 고민</h2>
              </div>
              <button
                className="text-button"
                onClick={() => onNavigate?.("feed")}
              >
                전체 보기 <Icon name="arrow" size={18} />
              </button>
            </div>
            <div className="b-story-list">
              {posts.slice(0, 2).map((story) => (
                <StoryCard
                  key={story.id}
                  story={story}
                  compact
                  onSelect={onSelectPost}
                />
              ))}
            </div>
          </div>

          <HomePlaces reviews={placeReviews} onNavigate={onNavigate} />
        </section>

        <section className="resolved-feed" id="reviews">
          <div className="section-heading">
            <div>
              <span className="section-kicker">AFTER THE STORY</span>
              <h2>해결 후기 모아보기</h2>
              <p>고민을 나눈 뒤, 관계가 달라진 이야기를 만나보세요.</p>
            </div>
            <button
              className="text-button"
              onClick={() => onNavigate?.("reviews")}
            >
              후기 전체 보기 <Icon name="arrow" size={18} />
            </button>
          </div>
          <div className="resolved-grid">
            {resolvedPosts.map((post) => (
              <button
                className="resolved-card"
                key={post.id}
                onClick={() => onSelectReview?.(post)}
              >
                <div className="resolved-origin">
                  <span>{post.category}</span>
                  <p>
                    <b>이전 고민</b>
                    {post.title}
                  </p>
                </div>
                <div className="resolved-body">
                  <span className="resolved-badge">
                    <Icon name="sparkle" size={14} /> 해결했어요
                  </span>
                  <h3>{post.resolution?.title}</h3>
                  <p>{preview(post.resolution?.body ?? "")}</p>
                </div>
                <div className="resolved-stats">
                  <span>
                    <Icon name="heart" size={16} /> 도움됐어요 {post.likes}
                  </span>
                  <span>
                    <Icon name="chat" size={16} /> {post.comments}
                  </span>
                  <Icon name="arrow" size={17} />
                </div>
              </button>
            ))}
          </div>
        </section>

        <CafeBanner />

        <section className="b-journey-strip">
          <span>
            <b>01</b>
            <Icon name="pen" size={19} /> 고민을 나누고
          </span>
          <Icon name="arrow" size={17} />
          <span>
            <b>02</b>
            <Icon name="chat" size={19} /> 다른 시선을 만나고
          </span>
          <Icon name="arrow" size={17} />
          <span>
            <b>03</b>
            <Icon name="map" size={19} /> 우리답게 화해해요
          </span>
        </section>
      </main>
      <SiteFooter onNavigate={onNavigate} />
      <MobileNav onNavigate={onNavigate} />
    </div>
  )
}

function SiteFooter({ onNavigate }: { onNavigate?: (page: Page) => void }) {
  const [termsOpen, setTermsOpen] = useState<TermsKind | null>(null)
  const [inquiryOpen, setInquiryOpen] = useState(false)
  const enterCafe = useEnterCafe()
  const go = (page: Page) => (event: MouseEvent) => {
    event.preventDefault()
    onNavigate?.(page)
  }

  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <Logo inverse />
        <div className="site-footer-body">
          <nav className="site-footer-links" aria-label="사이트 정보">
            <button type="button" onClick={() => setTermsOpen("terms")}>이용약관</button>
            <button type="button" className="is-strong" onClick={() => setTermsOpen("privacy")}>
              개인정보처리방침
            </button>
            <a href="#" onClick={go("feed")}>고민 나누기</a>
            <a href="#" onClick={go("places")}>해방 장소</a>
            <button type="button" className="site-footer-cafe" onClick={enterCafe}>
              <img src="/home/cafe-icon.svg" alt="" />
              연애해방 cafe
            </button>
          </nav>
          <p>연애해방 | 연애 고민, 함께 답을 찾는 곳</p>
          <p>Copyright © {new Date().getFullYear()} 연애해방. All Rights Reserved.</p>
          <button type="button" className="site-footer-mail" onClick={() => setInquiryOpen(true)}>
            관리자에게 문의하기
          </button>
        </div>
      </div>
      {termsOpen && <TermsSheet kind={termsOpen} onClose={() => setTermsOpen(null)} />}
      {inquiryOpen && <InquiryModal onClose={() => setInquiryOpen(false)} />}
    </footer>
  )
}
