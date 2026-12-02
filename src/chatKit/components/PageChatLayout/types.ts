import type { CwChatShellTabItem } from '../../../components/CwChatShell/types'
import type { ElectronAppUpdateBannerState } from '../../lib/electronAppUpdate'

/** 「我的」Tab 图标组件所需属性（item / active / iconStyles 由壳层插槽传入） */
export interface ChatShellMineTabbarIconProps {
  mineAvatarSrc: string
  mineAvatarText: string
  mineAvatarFallbackSrc: string
  mineAvatarLoading?: boolean
  connDotState: 'connected' | 'connecting' | 'disconnected' | 'muted'
  connDotTitle: string
}

/** 侧栏底栏「我的」入口所需属性 */
export interface ChatShellNavMineFooterProps {
  active?: boolean
  avatarSrc?: string
  avatarText?: string
  avatarFallbackSrc?: string
  loading?: boolean
  connDotState?: 'connected' | 'connecting' | 'disconnected' | 'muted'
  connDotTitle?: string
  tooltipTouchLongPress?: boolean
}

/**
 * 壳布局页面状态聚合。
 * 宿主把 hooks 的状态组装成一个对象（或 memo）传入。
 */
export interface ChatLayoutPageState {
  isElectronChat: boolean
  /** 品牌名（来自站点构建变量） */
  productName: string
  pageConfigReady: boolean
  pageConfigLoadError: string | null
  isBelowMd: boolean
  navTooltipTouchLongPress: boolean
  chatShellNavTabbarItems: CwChatShellTabItem[]
  mobileChatTabbarItems: CwChatShellTabItem[]
  chatTabbarKey: string
  mineTabbarIconProps: ChatShellMineTabbarIconProps
  navMineFooterProps: ChatShellNavMineFooterProps
  showNavMineFooter: boolean
  isMineTabItem: (item: CwChatShellTabItem) => boolean
  showChatShellNav: boolean
  showMobileBottomTabbar: boolean
  desktopDownloadBusy: boolean
  desktopDownloadPlatformLabel: string
  showWideScreenDownloadEntry: boolean
  electronUpdateState: ElectronAppUpdateBannerState
}

/**
 * 壳布局页面动作聚合。
 * 与 {@link ChatLayoutPageState} 配套，宿主用对象字面量注入。
 */
export interface ChatLayoutPageActions {
  onChatTabbarChange: (key: string) => void
  setChatTabbarKey: (key: string) => void
  onShellNavMineClick: () => void
  downloadDesktopClient: () => void | Promise<void>
}