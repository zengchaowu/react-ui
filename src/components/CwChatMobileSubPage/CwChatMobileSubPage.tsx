import CwChatMobileNavBar from '../CwChatMobileNavBar/CwChatMobileNavBar'
import type { CwChatMobileSubPageProps } from './types'

/** 移动端二级页骨架：顶栏 + 可滚动内容区 */
export default function CwChatMobileSubPage({
  title = '',
  backAriaLabel = '',
  leadingNav = 'back',
  pageClass = 'bg-[var(--bg-color-page)]',
  rightSlot,
  children,
  onBack,
}: CwChatMobileSubPageProps) {
  return (
    <div
      className={['flex h-full min-h-0 w-full flex-col', pageClass]
        .filter(Boolean)
        .join(' ')}
    >
      <CwChatMobileNavBar
        title={title}
        backAriaLabel={backAriaLabel}
        leadingNav={leadingNav}
        rightSlot={rightSlot}
        onBack={onBack}
      />
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">{children}</div>
    </div>
  )
}