import CwChatShellTabIcon from '../CwChatShellTabIcon/CwChatShellTabIcon'
import CwChatShellConnDot from '../CwChatShellConnDot/CwChatShellConnDot'
import CwLoading from '../CwLoading/CwLoading'
import { CW_CHAT_SHELL_DEFAULT_AVATAR_SRC } from '@zengchaowu/ui-shared/components/CwChatShell/constants'
import { useCommonChatShellText as useCwText } from '../../i18n/domains/commonChatShell'
import type { CwChatShellTabbarIconProps } from './types'

/** 壳层 Tab 图标 + 连接状态角标 + 头像加载遮罩 */
export default function CwChatShellTabbarIcon({
  item,
  active,
  iconStyles,
  mineAvatarSrc = '',
  mineAvatarText = '',
  mineAvatarFallbackSrc = CW_CHAT_SHELL_DEFAULT_AVATAR_SRC,
  mineAvatarSize,
  mineAvatarLoading = false,
  connDotState = 'muted',
  connDotTitle = '',
  showConnDot = true,
}: CwChatShellTabbarIconProps) {
  const t = useCwText()

  return (
    <CwChatShellTabIcon
      item={item}
      active={active}
      iconStyles={iconStyles}
      mineAvatarSrc={mineAvatarSrc}
      mineAvatarText={mineAvatarText || t('commonChatShell.shell.me')}
      mineAvatarFallbackSrc={mineAvatarFallbackSrc}
      mineAvatarSize={mineAvatarSize}
      avatarBadgeSlot={
        showConnDot ? (
          <CwChatShellConnDot
            state={connDotState}
            title={connDotTitle || t('commonChatShell.shell.connDotPreview')}
            tabbar
          />
        ) : undefined
      }
      avatarOverlaySlot={
        mineAvatarLoading ? <CwLoading type="spinner" size="small" /> : undefined
      }
    />
  )
}