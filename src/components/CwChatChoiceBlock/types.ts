import type { ImChoiceDisplayProps } from '@zengchaowu/shared/types/im-message-display'

/** `im.choice` 方向确认卡片：宿主只需把展示块 props 原样传入，非法的块自行隐藏 */
export interface CwChatChoiceBlockProps {
  /** `im.choice` 块的原始 props（内部按共享解析函数归一化） */
  displayProps: Record<string, unknown>
  /** 所属消息 id（元素埋点用） */
  chatMessageId?: string
  /** 禁用交互（如多选模式） */
  disabled?: boolean
  className?: string
  /** 用户选定：宿主据此以当前用户身份发送文本消息 */
  onPick?: (payload: CwChatChoiceBlockPickPayload) => void
}

/** 用户选定后向外抛出：文案已按共享函数拼好，宿主直接作为文本消息发送 */
export interface CwChatChoiceBlockPickPayload {
  /** 选中的选项 id（单选长度恒为 1） */
  optionIds: string[]
  /** 实际发送给会话的文本 */
  text: string
}

export type { ImChoiceDisplayProps }
