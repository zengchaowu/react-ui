import type { AiMcpMarketItemView } from '@zengchaowu/shared/functions/ai/aiMcpMarketView'

/** MCP 安装 / 配置表单提交值（明文凭据只在这一个方向出现） */
export interface AiChatSettingsMcpInstallInput {
  /** `user_instance` 模式必填 */
  serverUrl?: string
  /** 凭据字段 key → 明文；空串表示不修改 */
  credentials: Record<string, string>
}

/**
 * MCP 市场面板所需的最小依赖集（与 Vue 版同形）。
 *
 * 设置弹窗内嵌时传完整 deps；其它业务设置页独立挂载只需提供这些字段。
 */
export interface AiChatSettingsMcpDeps {
  showMcpSection?: boolean
  mcpItems?: AiMcpMarketItemView[]
  mcpLoading?: boolean
  mcpError?: string
  /** 正在执行动作的条目 id */
  mcpBusyId?: string
  reloadMcp?: () => void
  /** 安装 / 更新；返回 false 表示失败（表单保留），其它值视为成功 */
  installMcp?: (
    item: AiMcpMarketItemView,
    input: AiChatSettingsMcpInstallInput,
  ) => Promise<boolean | void> | boolean | void
  setMcpEnabled?: (item: AiMcpMarketItemView, enabled: boolean) => void
  /** OAuth 授权连接；宿主打开官方授权弹窗并等待回调 */
  connectMcp?: (item: AiMcpMarketItemView) => Promise<boolean | void> | boolean | void
  uninstallMcp?: (item: AiMcpMarketItemView) => void
}

export type BsAiChatMcpMarketPanelProps = {
  deps: AiChatSettingsMcpDeps
  className?: string
}
