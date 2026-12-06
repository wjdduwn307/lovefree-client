import { useState, type FormEvent } from 'react'
import { INQUIRY_CATEGORIES, sendInquiry, type InquiryCategory } from '../data/inquiries'
import { ApiError } from '../lib/api'

const MAX_LENGTH = 2000

// 홈 하단 "관리자에게 문의하기" 창. 보낸 문의는 관리자 화면의 문의함에서 볼 수 있어요
export default function InquiryModal({ onClose }: { onClose: () => void }) {
  const [category, setCategory] = useState<InquiryCategory>('일반 문의')
  // 답장 받을 이메일은 선택. 로그인한 계정 이메일도 자동으로 보내지 않아요
  const [replyEmail, setReplyEmail] = useState('')
  const [body, setBody] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    if (body.trim().length < 5) {
      setError('내용을 5자 이상 적어 주세요.')
      return
    }
    setSubmitting(true)
    try {
      await sendInquiry({ category, replyEmail, body })
      setDone(true)
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 429
          ? '문의를 너무 많이 보냈어요. 10분 뒤에 다시 보내 주세요.'
          : '문의를 보내지 못했어요. 잠시 후 다시 시도해 주세요.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  const inputClass =
    'w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm outline-none transition focus:border-pink-400'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div className="relative w-full max-w-sm rounded-2xl bg-white p-6" onClick={(e) => e.stopPropagation()}>
        <button
          className="absolute top-3 right-3 grid h-8 w-8 place-items-center rounded-full text-gray-400 transition hover:bg-gray-100 hover:text-gray-600"
          onClick={onClose}
          aria-label="닫기"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>

        {done ? (
          <>
            <h2 className="mb-1 text-lg font-bold">문의를 보냈어요</h2>
            <p className="mb-5 text-sm text-gray-500">
              {replyEmail.trim() ? (
                <>
                  확인 후 <b className="text-gray-700">{replyEmail.trim()}</b>(으)로 답장드릴게요.
                </>
              ) : (
                '소중한 의견 고마워요. 꼼꼼히 확인할게요.'
              )}
            </p>
            <button
              className="w-full rounded-xl bg-pink-500 p-2.5 font-semibold text-white transition hover:bg-pink-600"
              onClick={onClose}
            >
              확인
            </button>
          </>
        ) : (
          <>
            <h2 className="mb-1 text-lg font-bold">관리자에게 문의하기</h2>
            <p className="mb-5 text-sm text-gray-500">불편한 점, 신고, 제안 무엇이든 남겨 주세요.</p>
            {error && <p className="mb-2 text-sm text-red-500">{error}</p>}
            <form className="flex flex-col gap-2" onSubmit={submit}>
              <div className="flex flex-wrap gap-1.5">
                {INQUIRY_CATEGORIES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCategory(c)}
                    className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                      category === c
                        ? 'border-pink-500 bg-pink-500 text-white'
                        : 'border-gray-300 text-gray-500 hover:border-pink-300 hover:text-pink-500'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
              <input
                type="email"
                autoComplete="email"
                placeholder="답장 받을 이메일 (선택)"
                value={replyEmail}
                onChange={(e) => setReplyEmail(e.target.value)}
                className={inputClass}
              />
              <p className="-mt-1 px-1 text-[11px] text-gray-400">
                비워 두면 답장 없이 문의만 전달돼요. 적은 이메일은 관리자만 볼 수 있어요.
              </p>
              <textarea
                required
                rows={6}
                maxLength={MAX_LENGTH}
                placeholder="문의 내용을 적어 주세요. (5자 이상)"
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className={`${inputClass} resize-none`}
              />
              <p className="-mt-1 px-1 text-right text-[11px] text-gray-400">
                {body.length} / {MAX_LENGTH}
              </p>
              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-pink-500 p-2.5 font-semibold text-white transition hover:bg-pink-600 disabled:opacity-60"
              >
                {submitting ? '보내는 중…' : '문의 보내기'}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  )
}
