import { createContext, useContext, type ReactNode } from "react"

export type ConfirmOptions = {
  title: string
  message?: ReactNode
  confirmLabel?: string
  // 넣으면 이 글자의 체크박스를 체크해야 확인 버튼을 누를 수 있음 (탈퇴처럼 되돌릴 수 없는 일)
  checkLabel?: string
}

// 사이트 확인 창을 띄우고, 확인을 누르면 true / 취소하면 false
//   const confirm = useConfirm()
//   if (!(await confirm({ title: "삭제할까요?" }))) return
export type Confirm = (options: ConfirmOptions) => Promise<boolean>

export const ConfirmContext = createContext<Confirm>(async () => false)

export function useConfirm() {
  return useContext(ConfirmContext)
}

// 이유를 적는 확인 창 (관리자 숨기기·삭제). 확인하면 적은 이유, 취소하면 null
//   const askReason = usePromptReason()
//   const reason = await askReason({ title: "숨길까요?", placeholder: "예: 광고" })
export type PromptOptions = ConfirmOptions & { placeholder?: string }
export type PromptReason = (options: PromptOptions) => Promise<string | null>

export const PromptReasonContext = createContext<PromptReason>(async () => null)

export function usePromptReason() {
  return useContext(PromptReasonContext)
}
