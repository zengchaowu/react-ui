import ChatElectronWindowTitleBar from '../CwChatElectronWindowTitleBar/CwChatElectronWindowTitleBar'
import { ChatLayoutViewportProvider } from '../../chatKit/hooks/chatLayout/useChatLayoutViewport'
import { useAppLayoutViewport } from '../../hooks/useAppLayoutViewport'
import { useCommonChatShellText } from '../../i18n/domains/commonChatShell'
import type { BsChatStandaloneAppLayoutProps } from './types'

/**
 * 独立客户端根布局（等价 Vue `BsChatStandaloneAppLayout`）：
 * 订阅视口 / 输入方式信号并向下提供 `ChatLayoutViewportContext`，
 * 高度靠 vue-ui safe-area.css 的 `#app > *` 链（app-root-viewport-lock）。
 */
export default function BsChatStandaloneAppLayout({
  productName = '',
  isElectronApp = false,
  className,
  children,
  ...rest
}: BsChatStandaloneAppLayoutProps) {
  const { isBelowMd, isMobileTouchInteraction } = useAppLayoutViewport()
  const t = useCommonChatShellText()

  return (
    <ChatLayoutViewportProvider
      isBelowMd={isBelowMd}
      isMobileTouchInteraction={isMobileTouchInteraction}
    >
      <div
        {...rest}
        className={[
          'flex h-full min-h-0 w-full flex-col overflow-hidden bg-[var(--bg-color-container)]',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
      >
        {isElectronApp ? (
          <ChatElectronWindowTitleBar
            title={productName || t('commonChatShell.shell.productNameAi')}
            background="secondarycontainer"
            titleSize="sm"
          />
        ) : null}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          {children}
        </div>
      </div>
    </ChatLayoutViewportProvider>
  )
}