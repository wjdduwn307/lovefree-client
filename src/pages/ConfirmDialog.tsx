import { useEffect, useRef, useState, type ReactNode } from "react"

// 사이트 디자인에 맞춘 확인 창 (브라우저 기본 confirm 대신 사용)
export default function ConfirmDialog({
  title,
  message,
  confirmLabel = "확인",
  cancelLabel = "취소",
  checkLabel,
  reasonPlaceholder,
  onConfirm,
  onCancel,
}: {
  title: string
  message?: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  checkLabel?: string
  // 넣으면 이유 입력칸을 보여주고, 2자 이상 적어야 확인할 수 있음 (관리자 숨기기·삭제)
  reasonPlaceholder?: string
  onConfirm: (reason: string) => void
  onCancel: () => void
}) {
  const confirmRef = useRef<HTMLButtonElement>(null)
  const checkRef = useRef<HTMLInputElement>(null)
  const reasonRef = useRef<HTMLTextAreaElement>(null)
  const [checked, setChecked] = useState(false)
  const [reason, setReason] = useState("")
  const askReason = reasonPlaceholder !== undefined
  const locked = (Boolean(checkLabel) && !checked) || (askReason && reason.trim().length < 2)

  useEffect(() => {
    // 체크박스·이유 입력칸이 있으면 확인 버튼이 잠겨 있으니 그쪽에 먼저 포커스
    ;(reasonRef.current ?? checkRef.current ?? confirmRef.current)?.focus()
    function onKey(e: KeyboardEvent) {
      if (e.key !== "Escape") return
      // 아래에 열린 창(장소 후기 등)까지 같이 닫히지 않게 여기서 멈춤
      e.stopPropagation()
      onCancel()
    }
    window.addEventListener("keydown", onKey, true)
    return () => window.removeEventListener("keydown", onKey, true)
  }, [onCancel])

  return (
    <div className="confirm-backdrop" onClick={onCancel}>
      <div
        className="confirm-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="confirm-title">{title}</h2>
        {message && <p>{message}</p>}
        {askReason && (
          <textarea
            ref={reasonRef}
            className="confirm-reason"
            value={reason}
            maxLength={200}
            placeholder={reasonPlaceholder}
            aria-label="이유"
            onChange={(e) => setReason(e.target.value)}
          />
        )}
        {checkLabel && (
          <label className="confirm-check">
            <input
              ref={checkRef}
              type="checkbox"
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
            />
            <span>{checkLabel}</span>
          </label>
        )}
        <div className="confirm-actions">
          <button type="button" className="confirm-cancel" onClick={onCancel}>
            {cancelLabel}
          </button>
          <button
            ref={confirmRef}
            type="button"
            className="confirm-ok"
            disabled={locked}
            onClick={() => onConfirm(reason.trim())}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
