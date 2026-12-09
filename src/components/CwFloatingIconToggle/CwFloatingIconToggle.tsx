import { createPortal } from 'react-dom'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { CwIcon } from '../CwIcon'
import type { CwFloatingIconToggleProps } from './types'
import { floatingIconToggleBase } from './styles'
import { useBrowserFocusVisible } from '../../hooks/useBrowserFocusVisible'
import { useCwFloatingLauncher } from '../../hooks/useCwFloatingLauncher'

/**
 * 圆形浮动图标开关：主按钮表示一个开 / 关状态（active 高亮），可选小号副按钮承载
 * 次要动作，角标承载「待连接 / 失败」提示。
 *
 * 与 Vue 版一致：只负责结构与无障碍属性，状态、文案与动作由宿主通过
 * state / actions 注入；位置与层级可由 positionClass / zIndexClass 覆盖。
 * 拖动定位来自 `useCwFloatingLauncher`，拖动结束的点击会被吞掉。
 */
export function CwFloatingIconToggle({
  state,
  actions,
  size = 'large',
  positionClass = 'bottom-24 left-4',
  zIndexClass = 'z-[var(--z-index-float)]',
  draggable = true,
  storageKey = '',
  dragThreshold = 4,
  viewportMargin = 0,
  className,
  ...rest
}: CwFloatingIconToggleProps) {
  const styles = floatingIconToggleBase
  const { isFocusVisible, handleFocus, handleBlur } = useBrowserFocusVisible()
  const { launcherStyle, onLauncherPointerDown, consumeLauncherDrag } = useCwFloatingLauncher({
    storageKey: storageKey || undefined,
    dragThreshold,
    viewportMargin,
  })

  const iconSize = size === 'large' ? 1.5 : 1.25

  const mainClassList = [
    styles.main,
    size === 'large' ? styles.mainSizeLarge : styles.mainSizeMedium,
    state.disabled ? styles.mainDisabled : state.active ? styles.mainActive : styles.mainIdle,
    isFocusVisible && !state.disabled ? styles.mainFocused : '',
  ]
    .filter(Boolean)
    .join(' ')

  const secondaryClassList = [
    styles.secondary,
    styles.secondarySize,
    state.secondaryDisabled
      ? styles.secondaryDisabled
      : state.secondaryActive
        ? styles.secondaryActive
        : styles.secondaryIdle,
    isFocusVisible && !state.secondaryDisabled ? styles.secondaryFocused : '',
  ]
    .filter(Boolean)
    .join(' ')

  const badgeClassList = [styles.badge, state.badge === 'error' ? styles.badgeError : styles.badgeWaiting]
    .filter(Boolean)
    .join(' ')

  function onMainFocus() {
    if (state.disabled) return
    handleFocus()
  }

  function onSecondaryFocus() {
    if (state.secondaryDisabled) return
    handleFocus()
  }

  function onMainClick() {
    if (state.disabled) return
    // 拖拽松手后的这次 click 不算点击，避免一拖就开关一次
    if (draggable && consumeLauncherDrag()) return
    actions.toggle()
  }

  function onSecondaryClick() {
    if (state.secondaryDisabled) return
    actions.secondary?.()
  }

  /** 副按钮不参与拖动：命中副按钮时直接放行 */
  function onRootPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (!draggable) return
    const target = event.target as HTMLElement | null
    if (target?.closest?.('[data-cw-floating-secondary]')) return
    onLauncherPointerDown(event)
  }

  return createPortal(
    <div
      className={[styles.root, positionClass, zIndexClass, className].filter(Boolean).join(' ')}
      style={draggable ? launcherStyle : undefined}
      onPointerDown={onRootPointerDown}
    >
      <button
        {...rest}
        type="button"
        className={mainClassList}
        aria-label={state.label}
        title={state.label}
        aria-pressed={state.active}
        disabled={state.disabled}
        onClick={onMainClick}
        onFocus={onMainFocus}
        onBlur={handleBlur}
      >
        <CwIcon name={state.icon} size={iconSize} className={styles.icon} aria-hidden="true" />
        {state.badge && state.badge !== 'none' ? (
          <span className={badgeClassList} aria-hidden="true" />
        ) : null}
      </button>

      {state.secondaryIcon ? (
        <button
          type="button"
          data-cw-floating-secondary
          className={secondaryClassList}
          aria-label={state.secondaryLabel}
          title={state.secondaryLabel}
          aria-pressed={state.secondaryActive}
          disabled={state.secondaryDisabled}
          onClick={onSecondaryClick}
          onFocus={onSecondaryFocus}
          onBlur={handleBlur}
        >
          <CwIcon
            name={state.secondaryIcon}
            size={1}
            className={styles.secondaryIcon}
            aria-hidden="true"
          />
        </button>
      ) : null}
    </div>,
    document.body,
  )
}

export default CwFloatingIconToggle