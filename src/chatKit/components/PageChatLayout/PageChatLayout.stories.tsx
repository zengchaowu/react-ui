import type { Meta, StoryObj } from '@storybook/react'
import { storybookChatDefaultAvatarSrc } from '@zengchaowu/ui-shared/storybook/chatDefaultAvatar'
import type { CwChatShellTabItem } from '../../../components/CwChatShell/types'
import type { ElectronAppUpdateBannerState } from '../../lib/electronAppUpdate'
import PageChatLayout from './PageChatLayout'
import type { ChatLayoutPageActions, ChatLayoutPageState } from './types'

const tabs: CwChatShellTabItem[] = [
  { key: 'im', label: '消息', icon: 'chat--msg--chat-line', iconName: 'chat--msg--chat-line' },
  {
    key: 'contacts',
    label: '通讯录',
    icon: 'common--user--user-line',
    iconName: 'common--user--user-line',
  },
  {
    key: 'mine',
    label: '我的',
    icon: 'common--user--user-line',
    iconName: 'common--user--user-line',
    useMineAvatar: true,
  },
]

const electronUpdateState: ElectronAppUpdateBannerState = {
  phase: 'idle',
  nextVersion: null,
  downloadPercent: null,
  forceStatus: 'optional',
  bannerVisible: false,
  dismissReadyBanner: () => {},
  applyElectronUpdate: () => {},
}

const baseState: ChatLayoutPageState = {
  isElectronChat: false,
  productName: '朝夕',
  pageConfigReady: true,
  pageConfigLoadError: null,
  isBelowMd: false,
  navTooltipTouchLongPress: false,
  chatShellNavTabbarItems: tabs,
  mobileChatTabbarItems: tabs,
  chatTabbarKey: 'im',
  mineTabbarIconProps: {
    mineAvatarSrc: '',
    mineAvatarText: '我',
    mineAvatarFallbackSrc: storybookChatDefaultAvatarSrc,
    connDotState: 'connected',
    connDotTitle: '在线',
  },
  navMineFooterProps: {
    active: true,
    avatarText: '我',
    avatarFallbackSrc: storybookChatDefaultAvatarSrc,
    connDotState: 'connected',
    connDotTitle: '在线',
  },
  showNavMineFooter: true,
  isMineTabItem: (item) => item.key === 'mine',
  showChatShellNav: true,
  showMobileBottomTabbar: true,
  desktopDownloadBusy: false,
  desktopDownloadPlatformLabel: 'Windows',
  showWideScreenDownloadEntry: false,
  electronUpdateState,
}

const noopActions: ChatLayoutPageActions = {
  onChatTabbarChange: () => {},
  setChatTabbarKey: () => {},
  onShellNavMineClick: () => {},
  downloadDesktopClient: () => {},
}

const mainPlaceholder = (
  <div className="flex h-full w-full items-center justify-center bg-[var(--bg-color-page)] text-xs text-[var(--text-color-secondary)]">
    主区域（宿主按路由渲染页面）
  </div>
)

const meta: Meta<typeof PageChatLayout> = {
  title: '1. Components/Chat/PageChatLayout',
  component: PageChatLayout,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          'Chat 壳布局页：Electron 标题栏 + 侧栏 / 移动底栏导航 + 主区域；`pageConfigReady` / `pageConfigLoadError` 控制加载与错误态。React 无 RouterView，主区域由可选 `mainSlot` 注入。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    state: { control: false },
    actions: { control: false },
    mainSlot: { control: false },
  },
  args: {
    state: baseState,
    actions: noopActions,
    mainSlot: mainPlaceholder,
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Mobile: Story = {
  args: {
    state: { ...baseState, isBelowMd: true, showNavMineFooter: false },
  },
}

export const Loading: Story = {
  args: {
    state: { ...baseState, pageConfigReady: false },
  },
}

export const LoadError: Story = {
  args: {
    state: {
      ...baseState,
      pageConfigReady: false,
      pageConfigLoadError: 'page-config.json 请求超时（mock）',
    },
  },
}