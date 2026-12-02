import type { KeyboardEvent as ReactKeyboardEvent } from 'react'
import type { CwMediaCardProps } from './types'

/**
 * 通用媒体卡片：固定比例预览区 + 标题行 + 元信息行。
 * 差异全部通过插槽处理，根节点为可点击容器，点击 / 右键等原生事件由使用方直接绑定。
 */
export function CwMediaCard({
  title,
  selected = false,
  clickable = true,
  thumbnailSlot,
  overlaySlot,
  cornerSlot,
  titleExtraSlot,
  metaSlot,
  className,
  onKeyDown,
  ...rest
}: CwMediaCardProps) {
  /** 容器不是原生 button，Enter / Space 手动派发 click，保持键盘可操作 */
  function handleKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    onKeyDown?.(event)
    if (!clickable) return
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    event.currentTarget.click()
  }

  const rootClassList = [
    'group relative flex h-full w-full flex-col overflow-hidden rounded-lg border bg-[var(--bg-color-container)] text-left transition-colors duration-150 outline-none hover:border-[var(--brand-color-6)] focus-visible:ring-2 focus-visible:ring-[var(--brand-color-6)]',
    selected ? 'border-[var(--brand-color-6)]' : 'border-[var(--border-color)]',
    clickable ? 'cursor-pointer' : 'cursor-default',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div
      {...rest}
      role={clickable ? 'button' : undefined}
      tabIndex={clickable ? 0 : undefined}
      className={rootClassList}
      onKeyDown={handleKeyDown}
    >
      <div className="relative flex aspect-[16/10] w-full items-center justify-center overflow-hidden bg-[var(--bg-color-component)]">
        {thumbnailSlot}
        {overlaySlot}
        {cornerSlot}
      </div>
      <div className="flex min-w-0 flex-1 items-start px-3 pb-3 pt-2.5">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex min-w-0 items-center gap-1.5">
            <span
              className="line-clamp-1 min-w-0 flex-1 text-sm font-semibold leading-snug text-[var(--text-color-primary)]"
              title={title}
            >
              {title}
            </span>
            {titleExtraSlot}
          </div>
          {metaSlot}
        </div>
      </div>
    </div>
  )
}

export default CwMediaCard