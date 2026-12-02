import { useMemo } from 'react'
import { defaultCwChatShellConnDotStyles } from '@zengchaowu/ui-shared/components/CwChatShell/styles'
import type { CwChatShellConnDotProps } from './types'

/** 实时通道连接状态圆点（tab 项 / 头像角标） */
export default function CwChatShellConnDot({
  state = 'muted',
  tabbar = true,
  title = '',
}: CwChatShellConnDotProps) {
  const s = defaultCwChatShellConnDotStyles

  const stateClass = useMemo(() => {
    switch (state) {
      case 'connected':
        return s.stateConnected
      case 'connecting':
        return s.stateConnecting
      case 'disconnected':
        return s.stateDisconnected
      default:
        return s.stateMuted
    }
  }, [state, s])

  const rootClassList = [s.root, tabbar && s.rootTabbar, stateClass]
    .filter(Boolean)
    .join(' ')

  return <span className={rootClassList} title={title} />
}