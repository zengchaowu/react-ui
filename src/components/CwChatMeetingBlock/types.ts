import type {
  ImMeetingDisplayParticipant,
  ImMeetingDisplayProps,
  ImMeetingDisplayTurn,
  ImReportDisplayTone,
} from '@zengchaowu/shared/types/im-message-display'

/** `im.meeting` 项目会议卡片：宿主把展示块 props 原样传入，非法的块自行隐藏 */
export interface CwChatMeetingBlockProps {
  /** `im.meeting` 块的原始 props（内部按共享解析函数归一化） */
  displayProps: Record<string, unknown>
  /** 所属消息 id（元素埋点用） */
  chatMessageId?: string
  /** 宿主要接「查看会议纪要」时传：不传则不渲染纪要按钮 */
  onOpenMinutes?: (payload: { docId: string }) => void
  className?: string
}

export type {
  ImMeetingDisplayParticipant,
  ImMeetingDisplayProps,
  ImMeetingDisplayTurn,
  ImReportDisplayTone,
}
