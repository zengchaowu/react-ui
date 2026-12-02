import { createContext, useContext, useMemo } from 'react'
import type { ReactNode } from 'react'
import { resolveShellTabEmbedUrl } from '@zengchaowu/shared/functions/shell/shellTabRoute'
import type { ChatShellTabConfig } from '@zengchaowu/shared/types/chat-shell-tab-config'
import { useCommonText as useCwText } from '../../i18n/domains/common'

/** Chat 壳层 Tab 配置上下文（对应 Vue `CHAT_SHELL_TABS_KEY`） */
export const ChatShellTabsContext = createContext<ChatShellTabConfig[] | null>(null)

export interface ChatShellTabsProviderProps {
  tabs: ChatShellTabConfig[]
  children?: ReactNode
}

/** 壳层在根部注入 Tab 配置，嵌入页据此解析 iframe 地址与标题 */
export function ChatShellTabsProvider({ tabs, children }: ChatShellTabsProviderProps) {
  return (
    <ChatShellTabsContext.Provider value={tabs}>
      {children}
    </ChatShellTabsContext.Provider>
  )
}

function readTabKeyFromLocation(): string {
  if (typeof window === 'undefined') return ''
  return new URLSearchParams(window.location.search).get('tab') ?? ''
}

export interface PageChatShellEmbedViewProps {
  /** 覆盖 context 中的 Tab 配置（优先于 `ChatShellTabsProvider`） */
  tabs?: ChatShellTabConfig[]
  /** 当前 Tab key（等价 Vue `route.query.tab`）；不传时读取 `location.search` 的 `tab` */
  tabKey?: string
}

/**
 * Chat 壳层 iframe 嵌入页（对应 vue-ui `PageChatShellEmbedView.vue`）。
 * React 侧没有 vue-router，`route.query.tab` 改由 `tabKey` 或 `location.search` 提供。
 */
export default function PageChatShellEmbedView({
  tabs,
  tabKey,
}: PageChatShellEmbedViewProps) {
  const t = useCwText()
  const contextTabs = useContext(ChatShellTabsContext)
  const shellTabs = tabs ?? contextTabs ?? []

  const resolvedTabKey = useMemo(
    () => String(tabKey ?? readTabKeyFromLocation()).trim(),
    [tabKey],
  )

  const embedSrc = useMemo(() => {
    if (!resolvedTabKey) return ''
    const tab = shellTabs.find((item) => item.key === resolvedTabKey)
    if (!tab?.route) return ''
    if (typeof window === 'undefined') return ''
    return (
      resolveShellTabEmbedUrl(tab.route, {
        hostname: window.location.hostname,
        protocol: window.location.protocol,
      }) ?? ''
    )
  }, [resolvedTabKey, shellTabs])

  const frameTitle = useMemo(() => {
    const tab = shellTabs.find((item) => item.key === resolvedTabKey)
    return tab?.label || resolvedTabKey || t('common.chatShellEmbed.frameTitle')
  }, [shellTabs, resolvedTabKey, t])

  if (embedSrc) {
    return (
      <iframe
        className="block h-full min-h-0 w-full flex-1 border-0 bg-[var(--bg-color-container)]"
        src={embedSrc}
        title={frameTitle}
        referrerPolicy="strict-origin-when-cross-origin"
      />
    )
  }

  return (
    <div className="flex h-full min-h-0 items-center justify-center text-sm text-[var(--text-color-secondary)]">
      {t('common.chatShellEmbed.noUrl')}
    </div>
  )
}