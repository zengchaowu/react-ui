import CwChatShellTabbarIcon from '../CwChatShellTabbarIcon/CwChatShellTabbarIcon'
import type { CwChatShellMineTabbarIconProps } from './types'

/** 壳层「我的」底栏项：把 mine 头像配置透传给 `CwChatShellTabbarIcon` */
export default function CwChatShellMineTabbarIcon({
  item,
  active,
  iconStyles,
  mineAvatarSrc,
  mineAvatarText,
  mineAvatarFallbackSrc,
  mineAvatarLoading,
  connDotState,
  connDotTitle,
}: CwChatShellMineTabbarIconProps) {
  return (
    <CwChatShellTabbarIcon
      item={item}
      active={active}
      iconStyles={iconStyles}
      mineAvatarSrc={mineAvatarSrc}
      mineAvatarText={mineAvatarText}
      mineAvatarFallbackSrc={mineAvatarFallbackSrc}
      mineAvatarLoading={mineAvatarLoading}
      connDotState={connDotState}
      connDotTitle={connDotTitle}
    />
  )
}