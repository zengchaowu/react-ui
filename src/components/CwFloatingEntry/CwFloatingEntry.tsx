import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CwIcon } from '../CwIcon'
import { CwBadge } from '../CwBadge'
import { CwWindowTitleBar } from '../CwWindowTitleBar'
import { CwFloatingWindowShell } from '../CwFloatingWindowShell'
import { CwFloatingWindowResizeHandles } from '../CwFloatingWindowResizeHandles'
import { useCommonFloatingEntryText as useCwText } from '../../i18n/domains/commonFloatingEntry'
import { useCwFloatingWindowEntryPanel } from './useCwFloatingWindowEntryPanel'
import { useCwFloatingLauncher } from '../../hooks/useCwFloatingLauncher'
import type { CwFloatingEntryProps } from './types'

/**
 * 通用「悬浮入口 + 浮窗」：右下角圆形按钮，可拖动挪位，点击打开可拖拽 / 缩放 / 全屏的浮窗。
 *
 * 窗口几何、持久化、Esc 关闭与手势全部来自 `useCwFloatingWindowEntryPanel`；
 * 入口按钮的拖动定位来自 `useCwFloatingLauncher`；本组件只负责结构与文案。
 * `ensureReady` 在首次打开前执行（如按需加载业务运行时），
 * 失败时回调 `onError`。面板内容首次打开后才挂载，关闭只隐藏，重开不重建内部连接。
 *
 * 展开状态两种用法：不传 `open` 时完全由内部状态控制（原有行为）；
 * 传 `open` 则以外部为准，内部切换 / Esc 关闭也会回调 `onOpenChange`。
 */
export function CwFloatingEntry({
  icon,
  label,
  storageKey = '',
  ensureReady,
  launcherClass = 'bottom-6 left-6',
  zIndexClass = 'z-[var(--z-index-scene-overlay)]',
  badgeCount = 0,
  open: openProp,
  onOpenChange,
  texts = {},
  children,
  onError,
}: CwFloatingEntryProps) {
  const t = useCwText()

  const {
    open,
    mountedOnce,
    maximized,
    shellStyle,
    gestureActive,
    onTitlePointerDown,
    onResizePointerDown,
    openPanel,
    closePanel,
    toggleMaximize,
  } = useCwFloatingWindowEntryPanel({ storageKey: storageKey || undefined })

  /** 入口按钮拖动位置：与浮窗 bounds 分开持久化，避免互相覆盖 */
  const {
    launcherStyle,
    dragging: launcherDragging,
    onLauncherPointerDown,
    consumeLauncherDrag,
  } = useCwFloatingLauncher({
    storageKey: storageKey ? `${storageKey}.launcher` : undefined,
  })

  const [opening, setOpening] = useState(false)

  /** 受控：外部 open 变化时同步到内部面板状态（首次打开同样补齐「已挂载」） */
  useEffect(() => {
    if (openProp === undefined) return
    if (openProp === open) return
    if (openProp) openPanel()
    else closePanel()
  }, [openProp, open, openPanel, closePanel])

  /** 内部切换（入口点击 / 标题栏关闭 / Esc）回写 onOpenChange，只在实际翻面时触发 */
  const previousOpenRef = useRef(open)
  useEffect(() => {
    if (previousOpenRef.current === open) return
    previousOpenRef.current = open
    if (openProp === undefined) return
    if (open === openProp) return
    onOpenChange?.(open)
  }, [open, openProp, onOpenChange])

  async function onLauncherClick() {
    // 拖动结束后的这次 click 不算点击，否则松手就会打开浮窗
    if (consumeLauncherDrag()) return
    if (opening || open) return
    setOpening(true)
    try {
      await ensureReady?.()
      openPanel()
    } catch (error) {
      onError?.(error)
    } finally {
      setOpening(false)
    }
  }

  const titleBarTexts = useMemo(
    () => ({
      closeWinLabel: texts.close ?? t('commonFloatingEntry.close'),
      minimizeWinLabel: texts.minimize ?? t('commonFloatingEntry.minimize'),
      maximizeWinLabel: texts.maximize ?? t('commonFloatingEntry.maximize'),
      restoreWinLabel: texts.restore ?? t('commonFloatingEntry.restore'),
    }),
    // t 随语言切换返回新值；texts 变化时重算
    [texts.close, texts.minimize, texts.maximize, texts.restore, t],
  )

  return createPortal(
    <div className={['pointer-events-none fixed inset-0', zIndexClass].filter(Boolean).join(' ')}>
      <button
        type="button"
        className={[
          'pointer-events-auto absolute inline-flex h-12 w-12 touch-none select-none items-center justify-center rounded-full bg-[var(--brand-color-6)] text-[var(--text-color-anti)] shadow-lg transition-transform hover:scale-105 disabled:cursor-progress',
          launcherDragging ? 'cursor-grabbing' : 'cursor-grab',
          launcherClass,
        ]
          .filter(Boolean)
          .join(' ')}
        style={open ? { ...launcherStyle, display: 'none' } : launcherStyle}
        aria-label={label}
        title={label}
        aria-busy={opening || undefined}
        disabled={opening}
        onPointerDown={onLauncherPointerDown}
        onClick={() => {
          void onLauncherClick()
        }}
      >
        <CwIcon name={icon} size={1.375} />
        {badgeCount > 0 ? (
          <CwBadge
            content={badgeCount}
            max={99}
            size="small"
            className="pointer-events-none absolute -right-0.5 -top-0.5"
          />
        ) : null}
      </button>

      <CwFloatingWindowShell
        className="pointer-events-auto"
        style={{ ...shellStyle, display: open ? undefined : 'none' }}
        maximized={maximized}
        noTransition={gestureActive}
        gestureActive={gestureActive}
        role="dialog"
        aria-label={label}
      >
        <CwWindowTitleBar
          mode="windows"
          maximized={maximized}
          texts={titleBarTexts}
          onDragPointerDown={onTitlePointerDown}
          onClose={closePanel}
          onMinimize={closePanel}
          onMaximize={toggleMaximize}
          startSlot={
            <span className="flex items-center gap-1.5 pl-1 text-xs font-medium text-[var(--text-color-primary)]">
              <CwIcon name={icon} size={1} />
              {label}
            </span>
          }
        />

        {mountedOnce ? children : null}

        <CwFloatingWindowResizeHandles
          visible={!maximized}
          onResizePointerdown={onResizePointerDown}
        />
      </CwFloatingWindowShell>
    </div>,
    document.body,
  )
}

export default CwFloatingEntry