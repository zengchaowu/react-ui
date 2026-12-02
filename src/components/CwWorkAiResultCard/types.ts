import type {
  WorkAiPanelArtifact,
} from '@zengchaowu/shared/functions/work/ai/reduceWorkAiPanelState'
import type { WorkAiChangeRecord } from '@zengchaowu/shared/functions/work/ai/workAiChangeRecord'

export type CwWorkAiResultCardState = {
  /** AI 本轮生成 / 写入过的文档 */
  artifacts: WorkAiPanelArtifact[]
  /** AI 本轮改动过的文档（追加 / 整篇替换） */
  changes: WorkAiChangeRecord[]
  /** 权限拒绝记录 */
  denied: { tool: string; reason: string } | null
}

export type CwWorkAiResultCardActions = {
  onOpenArtifact?: (docId: string) => void
}

export type CwWorkAiResultCardProps = {
  state: CwWorkAiResultCardState
  actions?: CwWorkAiResultCardActions
  /** 额外 class，合并到根节点（Vue 为透传 attrs.class） */
  className?: string
}