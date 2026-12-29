import type {
  ImReportDisplayMetric,
  ImReportDisplayProps,
  ImReportDisplaySection,
  ImReportDisplayTone,
} from '@zengchaowu/shared/types/im-message-display'

/** `im.report` 阶段汇报卡片：宿主把展示块 props 原样传入，非法的块自行隐藏 */
export interface CwChatReportBlockProps {
  /** `im.report` 块的原始 props（内部按共享解析函数归一化） */
  displayProps: Record<string, unknown>
  /** 所属消息 id（元素埋点用） */
  chatMessageId?: string
  className?: string
}

export type {
  ImReportDisplayMetric,
  ImReportDisplayProps,
  ImReportDisplaySection,
  ImReportDisplayTone,
}
