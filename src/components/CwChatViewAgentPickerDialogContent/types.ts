import type { ImAiChatAgentOption } from '@zengchaowu/shared/types/im-ai-agent'

export interface CwChatViewAgentPickerDialogContentProps {
  /** 与新建会话流程共用：创建会话进行中时禁用卡片点击 */
  submitting: boolean
  /** 站点注入：拉取并映射好的 Agent 选项 */
  loadAgents: () => Promise<ImAiChatAgentOption[]>

  /** 等价 Vue `@loaded`：拉取并映射完成（含空列表），供父级同步 `aiChatAgentOptions` 等缓存 */
  onLoaded?: (options: ImAiChatAgentOption[]) => void
  /** 等价 Vue `@empty`：列表为空且已提示后由父级关闭弹窗 */
  onEmpty?: () => void
  /** 等价 Vue `@pick` */
  onPick?: (userId: string) => void
}