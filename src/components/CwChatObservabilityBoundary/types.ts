import type { ReactNode } from 'react'

export interface CwChatObservabilityBoundaryProps {
  /** 等价 Vue 默认插槽 */
  children?: ReactNode
}

/** 出错兜底面板文案（由外层函数组件从 i18n 取，避免类组件内取文案） */
export interface CwChatObservabilityBoundaryTexts {
  title: string
  description: string
  reload: string
}