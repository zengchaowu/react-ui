import { useEffect, useMemo, useRef, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import type {
  CwSecondaryTabItem,
  CwSecondaryTabsProps,
} from './types'
import { resolveSecondaryTabsStyles } from './styles'
import { defaultTexts } from './texts'

const ROOT_SCROLL_CLASS =
  'flex-nowrap overflow-x-auto overflow-y-hidden [scrollbar-width:thin] [&::-webkit-scrollbar]:h-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[color-mix(in_srgb,var(--text-color-primary)_18%,transparent)]'

export function CwSecondaryTabs({
  activeTab,
  tabs,
  equalWidth = false,
  variant = 'default',
  appearance = 'default',
  texts: textsProp,
  tabSlot,
  onActiveTabChange,
  onChange,
  className,
  ...rest
}: CwSecondaryTabsProps) {
  const styles = resolveSecondaryTabsStyles(appearance)
  const texts = useMemo(
    () => ({ ...defaultTexts, ...(textsProp ?? {}) }),
    [textsProp],
  )

  const rootRef = useRef<HTMLDivElement | null>(null)
  const tabRefs = useRef(new Map<string | number, HTMLDivElement>())
  /** 首次定位不做动画，后续切换用平滑滚动 */
  const centeredOnce = useRef(false)

  /** 选中项自动居中：只在横向溢出时滚动，避免无溢出时整页跳动 */
  useEffect(() => {
    const root = rootRef.current
    if (!root || root.scrollWidth <= root.clientWidth) return
    const el = tabRefs.current.get(activeTab)
    if (!el) return
    const rootRect = root.getBoundingClientRect()
    const elRect = el.getBoundingClientRect()
    const delta =
      elRect.left - rootRect.left - (rootRect.width - elRect.width) / 2
    root.scrollTo({
      left: root.scrollLeft + delta,
      behavior: centeredOnce.current ? 'smooth' : 'auto',
    })
    centeredOnce.current = true
  }, [activeTab, tabs])

  function handleClick(tab: CwSecondaryTabItem) {
    if (tab.disabled) return
    if (activeTab === tab.value) return
    onActiveTabChange?.(tab.value)
    onChange?.(tab.value)
  }

  function handleKeyDown(
    event: ReactKeyboardEvent<HTMLDivElement>,
    tab: CwSecondaryTabItem,
  ) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      handleClick(tab)
    }
  }

  return (
    <div
      {...rest}
      ref={rootRef}
      className={[
        styles.root,
        equalWidth ? styles.rootEqualWidth : ROOT_SCROLL_CLASS,
        variant === 'stats' ? styles.rootStats : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      role="tablist"
      aria-label={texts.tablistLabel}
    >
      {tabs.map((tab) => {
        const active = activeTab === tab.value
        return (
          <div
            key={tab.value}
            ref={(el) => {
              if (el) tabRefs.current.set(tab.value, el)
              else tabRefs.current.delete(tab.value)
            }}
            role="tab"
            tabIndex={tab.disabled ? -1 : 0}
            className={[
              styles.tab,
              equalWidth ? styles.tabEqualWidth : 'flex-[0_0_auto]',
              variant === 'stats' ? styles.tabStats : '',
              active ? styles.tabActive : '',
              tab.disabled ? styles.tabDisabled : 'cursor-pointer',
            ]
              .filter(Boolean)
              .join(' ')}
            aria-disabled={tab.disabled ? 'true' : 'false'}
            aria-selected={active}
            onClick={() => handleClick(tab)}
            onKeyDown={(event) => handleKeyDown(event, tab)}
          >
            {typeof tabSlot === 'function' ? (
              tabSlot({ tab })
            ) : tabSlot !== undefined ? (
              tabSlot
            ) : (
              <span
                className={[
                  styles.tabText,
                  variant === 'stats' ? styles.tabTextStats : '',
                  active ? styles.tabTextActive : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                {tab.label}
              </span>
            )}
          </div>
        )
      })}
    </div>
  )
}

export default CwSecondaryTabs
