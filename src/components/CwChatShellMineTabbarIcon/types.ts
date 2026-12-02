import type { CwIconEmbed } from '@zengchaowu/ui-shared/components/CwIcon/types'
import type { ChatShellTabbarItem } from '@zengchaowu/shared/types/chat-shell-tab-config'

export type { ChatShellTabbarItem }

export interface CwChatShellMineTabbarIconProps {
  item: ChatShellTabbarItem
  active: boolean
  iconStyles: CwIconEmbed
  mineAvatarSrc: string
  mineAvatarText: string
  mineAvatarFallbackSrc: string
  mineAvatarLoading?: boolean
  connDotState: 'connected' | 'connecting' | 'disconnected' | 'muted'
  connDotTitle: string
}