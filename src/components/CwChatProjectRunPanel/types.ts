/** 项目进度面板对外契约（与 Vue 版同形） */
import type { ProjectRunProgressView } from '@zengchaowu/shared/functions/ai/projectRunProgress'

export type { ProjectRunProgressView }

export interface CwChatProjectRunPanelState {
  loading: boolean
  failed: boolean
  progress: ProjectRunProgressView | null
}

export interface CwChatProjectRunPanelProps {
  state: CwChatProjectRunPanelState
  /** 关闭面板 */
  onClose?: () => void
  /** 刷新进度 */
  onRefresh?: () => void
  className?: string
}
