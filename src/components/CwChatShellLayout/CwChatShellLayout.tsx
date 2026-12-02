import type { CSSProperties } from 'react'
import CwChatShellNav from '../CwChatShellNav/CwChatShellNav'
import CwChatShellMobileTabbar from '../CwChatShellMobileTabbar/CwChatShellMobileTabbar'
import type {
  CwChatShellLayoutProps,
  CwChatShellTabItem,
} from './types'
import {
  CW_CHAT_SHELL_MOBILE_TABBAR_TOOLTIP_OFFSET,
  CW_CHAT_SHELL_NAV_TABBAR_TOOLTIP_OFFSET,
} from '@zengchaowu/ui-shared/components/CwChatShell/constants'
import { defaultCwChatShellLayoutStyles } from '@zengchaowu/ui-shared/components/CwChatShell/styles'
import { tabbarOuterEdgeTopHairline } from '@zengchaowu/ui-shared/components/CwTabbar/styles'

/**
 * 聊天壳层布局：宽屏左侧导航 + 主区 + 窄屏底部 Tabbar。
 */
export default function CwChatShellLayout({
  value,
  navItems,
  mobileItems,
  showNav = true,
  navVisible = true,
  showMobileTabbar = false,
  frameHeight,
  navTooltipOffset = CW_CHAT_SHELL_NAV_TABBAR_TOOLTIP_OFFSET,
  mobileTooltipOffset = CW_CHAT_SHELL_MOBILE_TABBAR_TOOLTIP_OFFSET,
  navTooltipTouchLongPress = false,
  itemIconSlot,
  footerSlot,
  mainSlot,
  onUpdateModelValue,
  onChange,
}: CwChatShellLayoutProps) {
  const layoutStyles = defaultCwChatShellLayoutStyles

  const rootClassName = [
    layoutStyles.root,
    showMobileTabbar ? layoutStyles.rootMobileBottomTab : '',
  ]
    .filter(Boolean)
    .join(' ')

  const rootStyle: CSSProperties | undefined = frameHeight
    ? ({
        height: frameHeight,
        minHeight: frameHeight,
        maxHeight: frameHeight,
        '--chat-viewport-height': frameHeight,
      } as CSSProperties)
    : undefined

  return (
    <div className={rootClassName} style={rootStyle}>
      {showNav ? (
        <CwChatShellNav
          value={value}
          items={navItems}
          tooltipOffset={navTooltipOffset}
          tooltipTouchLongPress={navTooltipTouchLongPress}
          style={navVisible ? undefined : { display: 'none' }}
          itemIconSlot={itemIconSlot}
          footerSlot={footerSlot}
          onUpdateModelValue={(key) => onUpdateModelValue?.(key)}
          onChange={(key, item: CwChatShellTabItem) => onChange?.(key, item)}
        />
      ) : null}

      <div className={layoutStyles.main}>{mainSlot}</div>

      {showMobileTabbar ? (
        <div
          className={[layoutStyles.mobileTabbarWrap, tabbarOuterEdgeTopHairline]
            .filter(Boolean)
            .join(' ')}
        >
          <CwChatShellMobileTabbar
            value={value}
            items={mobileItems}
            tooltipOffset={mobileTooltipOffset}
            itemIconSlot={itemIconSlot}
            onUpdateModelValue={(key) => onUpdateModelValue?.(key)}
            onChange={(key, item: CwChatShellTabItem) => onChange?.(key, item)}
          />
        </div>
      ) : null}
    </div>
  )
}