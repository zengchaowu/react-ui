import {
  useEffect,
  useMemo,
  useRef,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react'
import type {
  CwSecondaryTabItem,
  CwSecondaryTabsProps,
} from './types'
import { resolveSecondaryTabsStyles } from './styles'
import { useDefaultTexts } from './texts'
import CwDiv from '../CwDiv/CwDiv'
import type { CwDivHandle } from '../CwDiv/CwDiv'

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
  const defaultTexts = useDefaultTexts()
  const texts = useMemo(
    () => ({ ...defaultTexts, ...(textsProp ?? {}) }),
    [defaultTexts, textsProp],
  )

  const scrollRef = useRef<CwDivHandle | null>(null)
  const tabRefs = useRef(new Map<string | number, HTMLDivElement>())
  /** 首次定位不做动画，后续切换用平滑滚动 */
  const centeredOnce = useRef(false)

  /** 选中项自动居中：只在横向溢出时滚动，避免无溢出时整页跳动 */
  useEffect(() => {
    const viewport = scrollRef.current?.viewport
    if (!viewport || viewport.scrollWidth <= viewport.clientWidth) return
    const el = tabRefs.current.get(activeTab)
    if (!el) return
    const viewportRect = viewport.getBoundingClientRect()
    const elRect = el.getBoundingClientRect()
    const delta =
      elRect.left - viewportRect.left - (viewportRect.width - elRect.width) / 2
    // 走 CwDiv 的 scrollTo：程序滚动不点亮滚动条
    scrollRef.current?.scrollTo({
      left: viewport.scrollLeft + delta,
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
    <CwDiv
      {...rest}
      ref={scrollRef}
      className={[styles.root, className].filter(Boolean).join(' ')}
      viewportClass="!flex-none"
      role="tablist"
      aria-label={texts.tablistLabel}
    >
      {/* 滚动条复用 CwDiv 的统一滑块：溢出时横向可滚，选中项自动居中 */}
      <div className={equalWidth ? styles.stripEqualWidth : styles.strip}>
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
    </CwDiv>
  )
}

export default CwSecondaryTabs
