import CwStackShell from '../CwStackShell/CwStackShell'
import type { CwChatOverlayStackShellProps } from './types'

/** 宽屏 overlay Dialog / 窄屏全屏页内：CwStack list/detail 壳（设置、会话设置、红包等复用） */
export default function CwChatOverlayStackShell({
  stack,
  pageClass = 'bg-[var(--bg-color-page)]',
  listSlot,
  detailSlot,
  className,
}: CwChatOverlayStackShellProps) {
  return (
    <div
      className={[
        'chat-overlay-stack-shell flex h-full min-h-0 w-full flex-col',
        pageClass,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <CwStackShell stack={stack} listSlot={listSlot} detailSlot={detailSlot} />
    </div>
  )
}