import { useEffect, type ReactNode } from 'react'
import {
  APP_CHROME_SAFE_TOP_CLASS,
  APP_PAGE_SCROLL_SAFE_BOTTOM_CLASS,
} from '@zengchaowu/ui-shared/constants/appSafeAreaClasses'
import { CwChatShellLayout } from '../../../components/CwChatShellLayout'
import type { CwChatShellItemIconSlotScope } from '../../../components/CwChatShell/types'
import { CwChatShellNavMineFooter } from '../../../components/CwChatShellNavMineFooter'
import { CwChatShellTabIcon } from '../../../components/CwChatShellTabIcon'
import CwLoading from '../../../components/CwLoading/CwLoading'
import CwChatShellMineTabbarIcon from '../../../components/CwChatShellMineTabbarIcon/CwChatShellMineTabbarIcon'
import CwChatShellDesktopDownloadEntry from '../../../components/CwChatShellDesktopDownloadEntry/CwChatShellDesktopDownloadEntry'
import CwChatElectronWindowTitleBar from '../../../components/CwChatElectronWindowTitleBar/CwChatElectronWindowTitleBar'
import CwChatShellCachedRouterView from '../../../components/CwChatShellCachedRouterView/CwChatShellCachedRouterView'
import BsChatImCallOverlay from '../../../components/BsChatImCallOverlay/BsChatImCallOverlay'
import {
  imGatewaySocketRef,
  subscribeImGatewaySocketConnection,
} from '../../lib/imGatewaySocket'
import { setupImCallSignaling } from '../../hooks/imCall/useImCallSession'
import { useCommonChatShellText } from '../../../i18n/domains/commonChatShell'
import type { ChatLayoutPageActions, ChatLayoutPageState } from './types'

export interface PageChatLayoutProps {
  /** 页面状态聚合（宿主用 memo / 普通对象传入） */
  state: ChatLayoutPageState
  /** 页面动作聚合（宿主注入路由 / hooks 能力） */
  actions: ChatLayoutPageActions
  /** 主区域内容（React 无 RouterView，默认渲染空的路由视图占位） */
  mainSlot?: ReactNode
}

/**
 * 壳布局页：Electron 标题栏 + 侧栏 / 移动底栏导航 + 主区域。
 * 对应 vue-ui `PageChatLayout`，只做组装，状态与动作全部由宿主注入。
 */
export default function PageChatLayout({ state, actions, mainSlot }: PageChatLayoutProps) {
  const t = useCommonChatShellText()

  const showFooter = state.showNavMineFooter || state.showWideScreenDownloadEntry

  useEffect(() => {
    setupImCallSignaling()
    let hadSocket = Boolean(imGatewaySocketRef.value)
    return subscribeImGatewaySocketConnection(() => {
      const hasSocket = Boolean(imGatewaySocketRef.value)
      if (hasSocket && !hadSocket) setupImCallSignaling()
      hadSocket = hasSocket
    })
  }, [])

  function renderItemIcon(scope: CwChatShellItemIconSlotScope): ReactNode {
    if (state.isMineTabItem(scope.item)) {
      return (
        <CwChatShellMineTabbarIcon
          item={scope.item}
          active={scope.active}
          iconStyles={scope.iconStyles}
          {...state.mineTabbarIconProps}
        />
      )
    }
    return (
      <CwChatShellTabIcon
        item={scope.item}
        active={scope.active}
        iconStyles={scope.iconStyles}
      />
    )
  }

  return (
    <div className="chat-layout box-border flex h-full max-h-full min-h-0 w-full flex-col overflow-hidden [&_.cw-chat-shell-layout__main]:flex [&_.cw-chat-shell-layout__main]:min-h-0 [&_.cw-chat-shell-layout__main]:flex-col [&_.cw-chat-shell-layout__main]:overflow-hidden [&_.cw-chat-shell-layout__main>*]:flex [&_.cw-chat-shell-layout__main>*]:min-h-0 [&_.cw-chat-shell-layout__main>*]:min-w-0 [&_.cw-chat-shell-layout__main>*]:flex-1 [&_.cw-chat-shell-layout__main>*]:flex-col [&_.cw-chat-shell-layout__main>*]:overflow-hidden">
      {state.isElectronChat ? (
        <div className="z-[var(--z-index-above)] shrink-0">
          <CwChatElectronWindowTitleBar title={state.productName || t('commonChatShell.shell.productName')} />
        </div>
      ) : null}
      <main className="chat-layout__body flex min-h-0 min-w-0 flex-1 flex-col self-stretch">
        {state.pageConfigLoadError ? (
          <div
            className={[
              'box-border flex flex-1 flex-col items-center justify-center gap-2 min-h-0 w-full p-6 bg-[var(--bg-color-container)]',
              APP_CHROME_SAFE_TOP_CLASS,
              APP_PAGE_SCROLL_SAFE_BOTTOM_CLASS,
            ].join(' ')}
            role="alert"
          >
            <p className="m-0 [font-size:var(--chat-conversation-title-font-size)] leading-snug text-[var(--text-color-primary)]">
              {t('commonChatShell.chatLayout.pageConfigLoadFailed')}
            </p>
            <p className="m-0 max-w-[26.25rem] text-center text-sm leading-normal text-[var(--text-color-secondary)]">
              {state.pageConfigLoadError}
            </p>
          </div>
        ) : !state.pageConfigReady ? (
          <div
            className={[
              'box-border flex flex-1 flex-col items-center justify-center gap-2 min-h-0 w-full p-6 bg-[var(--bg-color-container)]',
              APP_CHROME_SAFE_TOP_CLASS,
              APP_PAGE_SCROLL_SAFE_BOTTOM_CLASS,
            ].join(' ')}
            aria-busy="true"
            aria-label={t('commonChatShell.chatLayout.pageConfigLoading')}
          >
            <CwLoading type="spinner" size="medium" />
          </div>
        ) : (
          <CwChatShellLayout
            value={state.chatTabbarKey}
            navItems={state.chatShellNavTabbarItems}
            mobileItems={state.mobileChatTabbarItems}
            showNav={state.showChatShellNav}
            navVisible={!state.isBelowMd}
            navTooltipTouchLongPress={state.navTooltipTouchLongPress}
            showMobileTabbar={state.showMobileBottomTabbar}
            itemIconSlot={renderItemIcon}
            onUpdateModelValue={actions.setChatTabbarKey}
            onChange={actions.onChatTabbarChange}
            footerSlot={
              showFooter ? (
                <div className="flex flex-col items-center gap-2">
                  {state.showWideScreenDownloadEntry ? (
                    <CwChatShellDesktopDownloadEntry
                      platformLabel={state.desktopDownloadPlatformLabel}
                      busy={state.desktopDownloadBusy}
                      onClick={actions.downloadDesktopClient}
                    />
                  ) : null}
                  {state.showNavMineFooter ? (
                    <CwChatShellNavMineFooter
                      {...state.navMineFooterProps}
                      onClick={actions.onShellNavMineClick}
                    />
                  ) : null}
                </div>
              ) : null
            }
            mainSlot={mainSlot ?? <CwChatShellCachedRouterView />}
          />
        )}
      </main>
      <BsChatImCallOverlay />
    </div>
  )
}