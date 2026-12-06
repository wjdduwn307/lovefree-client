import { useState, type FormEvent } from "react"
import { useNavigate, useRevalidator } from "react-router"
import {
  adminHidePost,
  adminUnhidePost,
  createComment,
  deleteComment,
  deletePost,
  deleteResolution,
  isSignedIn,
  type FeedPost,
  type MyProfile,
  type PostComment,
  type Resolution,
} from "../data/feedPosts"
import { useConfirm, usePromptReason } from "../lib/confirm"
import { useToast } from "../lib/toast"
import { useIsAdmin } from "../lib/useIsAdmin"
import { displayRelationship, relationshipLabel } from "../lib/relationship"
import type { Page } from "../types"
import { AuthorName, Header, Icon, MobileNav } from "./Home"
import CommentLikeButton from "./CommentLikeButton"
import LikeButton from "./LikeButton"
import LoginModal from "./LoginModal"
import SaveButton from "./SaveButton"

export default function Detail({
  post,
  comments,
  myProfile,
  resolution,
  onNavigate,
}: {
  post: FeedPost
  comments: PostComment[]
  myProfile: MyProfile | null
  resolution?: Resolution
  onNavigate: (page: Page) => void
}) {
  const navigate = useNavigate()
  const revalidator = useRevalidator()
  const isAdmin = useIsAdmin()
  const [comment, setComment] = useState("")
  // 답글을 쓰고 있는 댓글(원래 댓글) id
  const [replyTo, setReplyTo] = useState<number | null>(null)
  const [replyText, setReplyText] = useState("")
  const [busy, setBusy] = useState(false)
  const [showLogin, setShowLogin] = useState(false)
  const confirm = useConfirm()
  const askReason = usePromptReason()
  const showToast = useToast()

  async function run(action: () => Promise<unknown>) {
    if (busy) return false
    setBusy(true)
    try {
      await action()
      return true
    } catch {
      window.alert("처리하지 못했어요. 잠시 후 다시 시도해주세요.")
      return false
    } finally {
      setBusy(false)
    }
  }

  async function submitComment(event: FormEvent) {
    event.preventDefault()
    const text = comment.trim()
    if (!text) return
    if (!(await isSignedIn())) {
      setShowLogin(true)
      return
    }

    const done = await run(async () => {
      await createComment(post.id, text)
      await revalidator.revalidate()
    })
    if (done) setComment("")
  }

  // 답글의 '답글' 버튼도 원래 댓글 밑에 달림 (답글은 한 단계만)
  async function openReply(rootId: number) {
    if (!(await isSignedIn())) {
      setShowLogin(true)
      return
    }
    setReplyTo(rootId)
    setReplyText("")
  }

  async function submitReply(event: FormEvent) {
    event.preventDefault()
    const text = replyText.trim()
    if (!text || replyTo === null) return

    const done = await run(async () => {
      await createComment(post.id, text, replyTo)
      await revalidator.revalidate()
    })
    if (done) setReplyTo(null)
  }

  // 원래 댓글 아래에 답글을 모아서 보여줌
  const roots = comments.filter((item) => item.parentId === null)
  const repliesOf = (id: number) => comments.filter((item) => item.parentId === id)
  const visibleCount = comments.filter((item) => !item.deleted).length

  function renderComment(item: PostComment, rootId: number, tone: number) {
    const isReply = item.parentId !== null
    return (
      <article
        className={`comment-item${isReply ? " comment-reply" : ""}${item.deleted ? " comment-deleted" : ""}`}
        key={item.id}
      >
        {isReply && <span className="reply-mark" aria-hidden="true">ㄴ</span>}
        <span className={`comment-avatar comment-avatar-${(tone % 4) + 1}${item.authorLeft ? " author-left" : ""}`}>
          <Icon name="heart" size={15} />
        </span>
        <div>
          {item.deleted ? (
            <p className="comment-deleted-text">삭제된 댓글입니다.</p>
          ) : (
            <>
              <div className="comment-meta">
                <AuthorName
                  admin={item.isAdminAuthor}
                  name={item.isAuthor ? "글쓴 해방이" : "해방이"}
                  highlight={item.isAuthor}
                  left={item.authorLeft}
                />
                {displayRelationship(item.relationship) && (
                  <span>{displayRelationship(item.relationship)}</span>
                )}
                <i />
                <time>{item.time}</time>
              </div>
              <p>{item.text}</p>
              <div className="comment-actions">
                <CommentLikeButton comment={item} />
                <button onClick={() => openReply(rootId)}>답글</button>
                {item.isMine && (
                  <button
                    className="danger"
                    disabled={busy}
                    onClick={() => removeComment(item.id)}
                  >
                    삭제
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </article>
    )
  }

  async function removeComment(commentId: number) {
    if (!(await confirm({ title: "댓글을 삭제할까요?", confirmLabel: "삭제" }))) return
    void run(async () => {
      await deleteComment(commentId)
      await revalidator.revalidate()
    })
  }

  async function removePost() {
    const ok = await confirm({
      title: "글을 삭제할까요?",
      message: "후기와 댓글도 함께 삭제돼요.",
      confirmLabel: "삭제",
    })
    if (!ok) return
    if (await run(() => deletePost(post.id))) navigate("/feed")
  }

  // 관리자: 남의 글 숨기기(이유 기록) / 다시 공개. 완전 삭제는 관리자 페이지의 숨긴 글 목록에서
  async function hidePost() {
    const reason = await askReason({
      title: "이 글을 숨길까요?",
      message: "피드·검색에서 사라지고 글쓴이에게만 숨긴 이유가 보여요. 관리자 페이지에서 되돌리거나 삭제할 수 있어요.",
      confirmLabel: "숨기기",
      placeholder: "숨기는 이유 (예: 광고, 욕설, 개인정보 노출)",
    })
    if (reason === null) return
    if (await run(() => adminHidePost(post.id, reason))) {
      showToast("글을 숨겼어요")
      await revalidator.revalidate()
    }
  }

  async function unhidePost() {
    if (!(await confirm({ title: "이 글을 다시 공개할까요?", confirmLabel: "다시 공개" }))) return
    if (await run(() => adminUnhidePost(post.id))) {
      showToast("글을 다시 공개했어요")
      await revalidator.revalidate()
    }
  }

  async function removeResolution() {
    if (!(await confirm({ title: "후기를 삭제할까요?", confirmLabel: "삭제" }))) return
    if (await run(() => deleteResolution(post.id))) navigate(`/feed/${post.id}`)
  }

  return (
    <div className="candidate-page page-b-white detail-page">
      <Header
        active={resolution ? "reviews" : "detail"}
        onNavigate={onNavigate}
      />
      <main className="detail-main">
        <button className="detail-back" onClick={() => onNavigate("feed")}>
          <Icon name="arrow" size={17} /> 고민 피드로 돌아가기
        </button>

        <article className="detail-article">
          {post.hiddenAt && (
            // 숨긴 글은 글쓴이 본인과 관리자만 볼 수 있음
            <div className="hidden-post-notice" role="note">
              <Icon name="sparkle" size={16} />
              <div>
                <strong>{post.isMine ? "관리자가 숨긴 글이에요" : "숨긴 글이에요"}</strong>
                <p>
                  {post.isMine
                    ? "다른 해방이들에게는 보이지 않아요."
                    : "글쓴이와 관리자에게만 보여요."}
                  {post.hiddenReason && ` 이유: ${post.hiddenReason}`}
                </p>
              </div>
              {isAdmin && (
                <button className="admin-moderate" disabled={busy} onClick={unhidePost}>
                  다시 공개
                </button>
              )}
            </div>
          )}
          <div className="detail-topic-row">
            <div>
              <span>{post.category}</span>
            </div>
            <time>{post.time}</time>
          </div>
          <h1>{post.title}</h1>

          <div className="detail-author-panel">
            <span className={`detail-avatar${post.authorLeft ? " author-left" : ""}`}>
              <Icon name="heart" size={22} />
            </span>
            <div className="detail-author-name">
              <AuthorName admin={post.isAdminAuthor} name="익명의 해방이" left={post.authorLeft} />
              <span>마음을 나눈 해방이</span>
            </div>
            <dl>
              <div>
                <dt>관계</dt>
                <dd>{displayRelationship(post.relationship) ?? "미입력"}</dd>
              </div>
              <div>
                <dt>글쓴이</dt>
                <dd>{post.authorGender}</dd>
              </div>
              <div>
                <dt>상대방</dt>
                <dd>{post.partnerGender}</dd>
              </div>
            </dl>
          </div>

          <div className="detail-body">
            {post.body
              .split("\n")
              .map((line, index) =>
                line ? <p key={index}>{line}</p> : <br key={index} />,
              )}
          </div>

          <div className="detail-reactions">
            <LikeButton post={post} size={18} label="공감해요" />
            <span>
              <Icon name="chat" size={18} /> 댓글 {visibleCount}
            </span>
            <SaveButton post={post} className="detail-bookmark" size={19} />
          </div>

          {post.isMine && (
            <div className="owner-actions">
              {!post.resolution && (
                <button onClick={() => navigate(`/feed/${post.id}/review`)}>
                  후기 쓰기
                </button>
              )}
              <button onClick={() => navigate(`/write/${post.id}`)}>
                글 수정
              </button>
              <button className="danger" disabled={busy} onClick={removePost}>
                글 삭제
              </button>
            </div>
          )}
          {/* 관리자는 본인 글도 숨길 수 있음 */}
          {isAdmin && !post.hiddenAt && (
            <div className="owner-actions">
              <button className="admin-moderate" disabled={busy} onClick={hidePost}>
                관리자 · 숨기기
              </button>
            </div>
          )}
        </article>

        {/* 해결된 글은 고민 피드에서 들어와도 아래에 후기가 이어서 보임 */}
        {post.resolution && (
          <section className="resolution-section">
            <span className="resolution-connector" aria-hidden="true">
              <i />
              <b />
            </span>
            <div className="resolution-card">
              <div className="resolution-card-heading">
                <span className="resolved-badge">
                  <Icon name="sparkle" size={15} /> 해결했어요
                </span>
                <time>{post.resolution.time}</time>
              </div>
              <p className="resolution-label">이 고민을 나눈 뒤</p>
              <h2>{post.resolution.title}</h2>
              <div className="resolution-body">
                {post.resolution.body
                  .split("\n")
                  .map((line, index) =>
                    line ? <p key={index}>{line}</p> : <br key={index} />,
                  )}
              </div>
              {post.resolution.changed[0] && (
                <div className="resolution-tip">
                  <span className="resolution-tip-label">
                    한 줄 해결 Tip
                  </span>
                  <p>{post.resolution.changed[0]}</p>
                </div>
              )}
              {post.isMine && (
                <div className="owner-actions">
                  <button onClick={() => navigate(`/feed/${post.id}/review`)}>
                    후기 수정
                  </button>
                  <button
                    className="danger"
                    disabled={busy}
                    onClick={removeResolution}
                  >
                    후기 삭제
                  </button>
                </div>
              )}
            </div>
          </section>
        )}

        <section className="comment-section">
          <div className="comment-heading">
            <div>
              <span className="section-kicker">WARM REPLIES</span>
              <h2>
                해방이들의 이야기 <b>{visibleCount}</b>
              </h2>
            </div>
            <p>서로를 존중하는 따뜻한 댓글을 남겨주세요.</p>
          </div>

          <form className="comment-form" onSubmit={submitComment}>
            <span className="comment-my-avatar">
              <Icon name="user" size={19} />
            </span>
            <div>
              <div className="comment-form-meta">
                <AuthorName
                  admin={isAdmin}
                  name={post.isMine ? "글쓴 해방이" : "해방이"}
                  highlight={post.isMine}
                />
                <span>
                  {relationshipLabel(myProfile?.status, myProfile?.relationship) ?? "관계 정보 미입력"}
                </span>
              </div>
              <textarea
                maxLength={500}
                placeholder="이 고민에 따뜻한 이야기를 건네주세요."
                value={comment}
                onChange={(event) => setComment(event.target.value)}
              />
              <div className="comment-form-actions">
                <span>{comment.length} / 500</span>
                <button
                  className="primary-button"
                  type="submit"
                  disabled={!comment.trim() || busy}
                >
                  댓글 등록
                </button>
              </div>
            </div>
          </form>

          <div className="comment-list">
            {roots.map((item, index) => (
              <div className="comment-thread" key={item.id}>
                {renderComment(item, item.id, index)}
                {repliesOf(item.id).map((reply, replyIndex) =>
                  renderComment(reply, item.id, index + replyIndex + 1),
                )}
                {replyTo === item.id && (
                  <form className="comment-reply-form" onSubmit={submitReply}>
                    <span className="reply-mark" aria-hidden="true">ㄴ</span>
                    <div>
                      <textarea
                        autoFocus
                        maxLength={500}
                        placeholder="답글을 남겨주세요."
                        value={replyText}
                        onChange={(event) => setReplyText(event.target.value)}
                      />
                      <div className="comment-form-actions">
                        <span>{replyText.length} / 500</span>
                        <div className="comment-actions">
                          <button type="button" onClick={() => setReplyTo(null)}>
                            취소
                          </button>
                          <button
                            className="primary-button"
                            type="submit"
                            disabled={!replyText.trim() || busy}
                          >
                            답글 등록
                          </button>
                        </div>
                      </div>
                    </div>
                  </form>
                )}
              </div>
            ))}
          </div>
        </section>
      </main>
      {showLogin && <LoginModal onClose={() => setShowLogin(false)} />}
      <MobileNav
        active={resolution ? "reviews" : "detail"}
        onNavigate={onNavigate}
      />
    </div>
  )
}
