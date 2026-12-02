/**
 * CwMediaMiniPlayer 的 props 契约。
 */
export interface CwMediaMiniPlayerProps {
  /** 是否展示迷你播放条 */
  visible: boolean
  title: string
  artist?: string
  coverUrl?: string
  playing?: boolean
  /** 秒 */
  duration?: number
  /** 秒 */
  position?: number
  /** 状态到达时间（ms） */
  syncedAt?: number
  openLabel?: string
  /** 点击播放条主体（Vue `open`） */
  onOpen?: () => void
  /** 播放 / 暂停（Vue `toggle`） */
  onToggle?: () => void
  /** 上一首（Vue `previous`） */
  onPrevious?: () => void
  /** 下一首（Vue `next`） */
  onNext?: () => void
  /** 关闭迷你播放条（Vue `close`） */
  onClose?: () => void
}