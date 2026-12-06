import { useState } from "react"
import { useNavigate, useRevalidator } from "react-router"
import {
  adminDeletePost,
  adminUnhidePost,
  type DeletionLog,
  type FeedPost,
} from "../data/feedPosts"
import {
  hideTerm,
  restoreTerm,
  saveTerm,
  type AdminTerm,
} from "../data/hotTopics"
import {
  deleteInquiry,
  setInquiryRead,
  type Inquiry,
} from "../data/inquiries"
import { useConfirm, usePromptReason } from "../lib/confirm"
import type { Page } from "../types"
import { Header, MobileNav } from "./Home"

function failureMessage(error: unknown) {
  return (error as { code?: string }).code === "23505"
    ? "이미 다른 검색어가 고정된 순위예요."
    : "처리하지 못했어요. 잠시 후 다시 시도해주세요."
}

function TermRow({ item }: { item: AdminTerm }) {
  const revalidator = useRevalidator()
  const confirm = useConfirm()
  const [label, setLabel] = useState(item.label ?? "")
  const [pin, setPin] = useState(item.pinnedRank ? String(item.pinnedRank) : "")
  const [busy, setBusy] = useState(false)

  async function run(action: () => Promise<void>) {
    setBusy(true)
    try {
      await action()
      await revalidator.revalidate()
    } catch (error) {
      window.alert(failureMessage(error))
    } finally {
      setBusy(false)
    }
  }

  function remove() {
    void (async () => {
      const ok = await confirm({
        title: `‘${item.term}’을(를) 순위에서 삭제할까요?`,
        confirmLabel: "삭제",
      })
      if (ok) await run(() => hideTerm(item.term))
    })()
  }

  if (item.hidden) {
    return (
      <div className="admin-term-row is-hidden" data-term={item.term}>
        <b>삭제됨</b>
        <div>
          <strong>{item.term}</strong>
          <small>최근 7일 {item.searchCount}회 검색</small>
        </div>
        <button
          className="admin-action"
          disabled={busy}
          onClick={() => void run(() => restoreTerm(item.term))}
        >
          복구
        </button>
      </div>
    )
  }

  return (
    <div className="admin-term-row" data-term={item.term}>
      <b>
        {item.currentRank
          ? String(item.currentRank).padStart(2, "0")
          : "-"}
      </b>
      <div>
        <strong>{item.term}</strong>
        <small>최근 7일 {item.searchCount}회 검색</small>
      </div>
      <input
        aria-label={`${item.term} 표시 이름`}
        maxLength={20}
        placeholder="표시 이름"
        value={label}
        onChange={(event) => setLabel(event.target.value)}
      />
      <select
        aria-label={`${item.term} 고정 순위`}
        value={pin}
        onChange={(event) => setPin(event.target.value)}
      >
        <option value="">자동</option>
        {[1, 2, 3, 4, 5].map((rank) => (
          <option key={rank} value={rank}>
            {rank}위 고정
          </option>
        ))}
      </select>
      <button
        className="admin-action"
        disabled={busy}
        onClick={() =>
          void run(() => saveTerm(item.term, label, pin ? Number(pin) : null))
        }
      >
        저장
      </button>
      <button className="admin-action danger" disabled={busy} onClick={remove}>
        삭제
      </button>
    </div>
  )
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleString("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  })
}

function InquiryCard({ item }: { item: Inquiry }) {
  const revalidator = useRevalidator()
  const confirm = useConfirm()
  const [busy, setBusy] = useState(false)

  async function run(action: () => Promise<void>) {
    setBusy(true)
    try {
      await action()
      await revalidator.revalidate()
    } catch {
      window.alert("처리하지 못했어요. 잠시 후 다시 시도해주세요.")
    } finally {
      setBusy(false)
    }
  }

  function remove() {
    void (async () => {
      const ok = await confirm({
        title: "이 문의를 삭제할까요?",
        message: "삭제하면 되돌릴 수 없어요.",
        confirmLabel: "삭제",
      })
      if (ok) await run(() => deleteInquiry(item.id))
    })()
  }

  // 이메일을 남기지 않은 문의는 답장할 수 없음
  const replyHref = item.replyEmail
    ? `mailto:${item.replyEmail}?subject=${encodeURIComponent(
        `[연애해방] ${item.category} 답변드립니다`,
      )}`
    : null

  return (
    <article className={`admin-inquiry ${item.isRead ? "" : "is-unread"}`}>
      <div className="admin-inquiry-head">
        <span className={`tag ${item.category === "신고" ? "is-report" : ""}`}>
          {item.category}
        </span>
        {!item.isRead && <span className="new">NEW</span>}
        {replyHref ? <a href={replyHref}>{item.replyEmail}</a> : <span>답장 이메일 없음</span>}
        <span>{item.fromMember ? "회원" : "비회원"}</span>
        <time dateTime={item.createdAt}>{formatDate(item.createdAt)}</time>
      </div>
      <p className="admin-inquiry-body">{item.body}</p>
      <div className="admin-inquiry-actions">
        {replyHref && (
          <a className="admin-action" href={replyHref}>
            답장하기
          </a>
        )}
        <button
          className="admin-action"
          disabled={busy}
          onClick={() => void run(() => setInquiryRead(item.id, !item.isRead))}
        >
          {item.isRead ? "안 읽음으로" : "읽음 처리"}
        </button>
        <button className="admin-action danger" disabled={busy} onClick={remove}>
          삭제
        </button>
      </div>
    </article>
  )
}

// 숨긴 글 한 줄: 다시 공개하거나, 이유를 적고 완전히 삭제(삭제 기록에 남음)
function HiddenPostCard({ post }: { post: FeedPost }) {
  const navigate = useNavigate()
  const revalidator = useRevalidator()
  const confirm = useConfirm()
  const askReason = usePromptReason()
  const [busy, setBusy] = useState(false)

  async function run(action: () => Promise<void>) {
    setBusy(true)
    try {
      await action()
      await revalidator.revalidate()
    } catch {
      window.alert("처리하지 못했어요. 잠시 후 다시 시도해주세요.")
    } finally {
      setBusy(false)
    }
  }

  async function unhide() {
    if (!(await confirm({ title: "이 글을 다시 공개할까요?", confirmLabel: "다시 공개" }))) return
    await run(() => adminUnhidePost(post.id))
  }

  async function remove() {
    const reason = await askReason({
      title: "이 글을 삭제할까요?",
      message: "댓글·후기와 함께 완전히 지워지고 되돌릴 수 없어요. 제목과 이유는 삭제 기록에 남아요.",
      confirmLabel: "삭제",
      placeholder: "삭제하는 이유",
    })
    if (reason === null) return
    await run(() => adminDeletePost(post.id, reason))
  }

  return (
    <article className="admin-inquiry">
      <div className="admin-inquiry-head">
        <span className="tag">{post.category}</span>
        <span>숨긴 날짜 {post.hiddenAt ? formatDate(post.hiddenAt) : ""}</span>
        <span>작성 {post.time}</span>
      </div>
      <button className="admin-post-title" onClick={() => navigate(`/feed/${post.id}`)}>
        {post.title}
      </button>
      <p className="admin-moderation-reason">
        <b>숨긴 이유</b> {post.hiddenReason || "적지 않음"}
      </p>
      <div className="admin-inquiry-actions">
        <button className="admin-action" disabled={busy} onClick={unhide}>
          다시 공개
        </button>
        <button className="admin-action danger" disabled={busy} onClick={remove}>
          삭제하기
        </button>
      </div>
    </article>
  )
}

function DeletionLogCard({ log }: { log: DeletionLog }) {
  return (
    <article className="admin-inquiry">
      <div className="admin-inquiry-head">
        {log.category && <span className="tag">{log.category}</span>}
        <span>삭제 {formatDate(log.deletedAt)}</span>
        <span>글 #{log.postId}</span>
      </div>
      <strong className="admin-post-title is-static">{log.title}</strong>
      <p className="admin-log-excerpt">{log.bodyExcerpt}…</p>
      {log.hiddenReason && (
        <p className="admin-moderation-reason">
          <b>숨긴 이유</b> {log.hiddenReason}
        </p>
      )}
      <p className="admin-moderation-reason is-delete">
        <b>삭제 이유</b> {log.reason}
      </p>
    </article>
  )
}

type AdminTab = "terms" | "inquiries" | "hidden" | "deleted"

const TAB_HINTS: Record<AdminTab, string> = {
  terms: "삭제한 검색어는 복구하기 전까지 순위에 다시 나오지 않아요.",
  inquiries:
    "홈 하단 ‘관리자에게 문의하기’로 들어온 문의예요. 이메일을 남긴 문의는 답장하기로 바로 메일을 쓸 수 있어요.",
  hidden: "게시글 상세에서 숨긴 글이에요. 다시 공개하거나, 이유를 적고 완전히 삭제할 수 있어요.",
  deleted: "삭제한 글의 제목·본문 앞부분과 숨긴 이유·삭제 이유가 남아 있어요.",
}

export default function Admin({
  terms,
  inquiries,
  hiddenPosts,
  deletionLogs,
  onNavigate,
}: {
  terms: AdminTerm[]
  inquiries: Inquiry[]
  hiddenPosts: FeedPost[]
  deletionLogs: DeletionLog[]
  onNavigate: (page: Page) => void
}) {
  const [tab, setTab] = useState<AdminTab>("terms")
  const unread = inquiries.filter((item) => !item.isRead).length

  return (
    <div className="candidate-page page-b-white feed-page">
      <Header active="admin" onNavigate={onNavigate} />
      <main className="feed-main">
        <section className="feed-intro">
          <div>
            <span className="section-kicker">ADMIN</span>
            <h1>관리자 페이지</h1>
            <p>{TAB_HINTS[tab]}</p>
          </div>
        </section>

        <div className="admin-tabs" role="tablist">
          <button
            role="tab"
            aria-selected={tab === "terms"}
            className={tab === "terms" ? "is-active" : ""}
            onClick={() => setTab("terms")}
          >
            Hot 주제
          </button>
          <button
            role="tab"
            aria-selected={tab === "inquiries"}
            className={tab === "inquiries" ? "is-active" : ""}
            onClick={() => setTab("inquiries")}
          >
            문의함
            {unread > 0 && <span className="admin-badge">{unread}</span>}
          </button>
          <button
            role="tab"
            aria-selected={tab === "hidden"}
            className={tab === "hidden" ? "is-active" : ""}
            onClick={() => setTab("hidden")}
          >
            숨긴 글
            {hiddenPosts.length > 0 && <span className="admin-badge">{hiddenPosts.length}</span>}
          </button>
          <button
            role="tab"
            aria-selected={tab === "deleted"}
            className={tab === "deleted" ? "is-active" : ""}
            onClick={() => setTab("deleted")}
          >
            삭제 기록
          </button>
        </div>

        {tab === "hidden" ? (
          <section className="admin-inquiry-list">
            {hiddenPosts.length === 0 ? (
              <p className="admin-inquiry-empty">숨긴 글이 없어요.</p>
            ) : (
              hiddenPosts.map((post) => <HiddenPostCard key={post.id} post={post} />)
            )}
          </section>
        ) : tab === "deleted" ? (
          <section className="admin-inquiry-list">
            {deletionLogs.length === 0 ? (
              <p className="admin-inquiry-empty">삭제한 글이 없어요.</p>
            ) : (
              deletionLogs.map((log) => <DeletionLogCard key={log.id} log={log} />)
            )}
          </section>
        ) : tab === "terms" ? (
          <section className="admin-term-list">
            {terms.map((item) => (
              <TermRow
                key={`${item.term}:${item.label}:${item.pinnedRank}:${item.hidden}`}
                item={item}
              />
            ))}
          </section>
        ) : (
          <section className="admin-inquiry-list">
            {inquiries.length === 0 ? (
              <p className="admin-inquiry-empty">아직 들어온 문의가 없어요.</p>
            ) : (
              inquiries.map((item) => <InquiryCard key={item.id} item={item} />)
            )}
          </section>
        )}
      </main>
      <MobileNav active="admin" onNavigate={onNavigate} />
    </div>
  )
}
