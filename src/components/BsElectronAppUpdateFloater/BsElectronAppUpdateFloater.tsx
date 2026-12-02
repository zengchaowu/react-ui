import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import CwIcon from '../CwIcon/CwIcon'
import CwLoading from '../CwLoading/CwLoading'
import type { BsElectronAppUpdateFloaterProps } from './types'
import { useChatImText as useCwText } from '../../i18n/domains/chatIm'

/** 桌面端更新浮标（等价 Vue `BsElectronAppUpdateFloater`）：右下角圆形按钮 + 展开面板 */
export default function BsElectronAppUpdateFloater({
  update,
}: BsElectronAppUpdateFloaterProps) {
  const t = useCwText()

  const {
    phase,
    nextVersion,
    downloadPercent,
    forceStatus,
    bannerVisible,
    dismissReadyBanner,
    applyElectronUpdate,
  } = update

  const [panelOpen, setPanelOpen] = useState(false)

  const floaterVisible = bannerVisible

  const statusLine = useMemo(() => {
    const v = nextVersion
    if (!v) return ''
    if (phase === 'downloading') {
      const p = downloadPercent
      if (p != null && p >= 0) {
        return t('chatIm.appUpdate.downloading', { version: v, percent: Math.round(p) })
      }
      return t('chatIm.appUpdate.downloadingNoPercent', { version: v })
    }
    if (forceStatus === 'required') {
      return t('chatIm.appUpdate.readyRequired', { version: v })
    }
    return t('chatIm.appUpdate.ready', { version: v })
  }, [nextVersion, phase, downloadPercent, forceStatus, t])

  const fabAriaLabel = useMemo(() => {
    if (phase === 'downloading') return statusLine
    if (phase === 'ready') {
      return t('chatIm.appUpdate.updateAvailable', { version: nextVersion ?? '' })
    }
    if (phase === 'applying') return t('chatIm.appUpdate.applying')
    return t('chatIm.appUpdate.apply')
  }, [phase, statusLine, nextVersion, t])

  const showReadyBadge = phase === 'ready'
  const fabBusy = phase === 'downloading' || phase === 'applying'

  const prevPhaseRef = useRef(phase)
  useEffect(() => {
    const prev = prevPhaseRef.current
    if (phase === 'ready' && prev !== 'ready') {
      setPanelOpen(true)
    }
    if (phase === 'downloading') {
      setPanelOpen(false)
    }
    if (phase === 'idle') {
      setPanelOpen(false)
    }
    prevPhaseRef.current = phase
  }, [phase])

  const floaterRoot = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!panelOpen) return
    function onDocumentPointerDown(event: PointerEvent) {
      const root = floaterRoot.current
      if (!root) return
      if (event.target instanceof Node && root.contains(event.target)) return
      setPanelOpen(false)
    }
    document.addEventListener('pointerdown', onDocumentPointerDown, true)
    return () => {
      document.removeEventListener('pointerdown', onDocumentPointerDown, true)
    }
  }, [panelOpen])

  function onFabClick() {
    if (phase === 'applying') return
    if (phase === 'ready') {
      setPanelOpen((open) => !open)
      return
    }
    if (phase === 'downloading') {
      setPanelOpen((open) => !open)
    }
  }

  function onDismissLater() {
    dismissReadyBanner()
    setPanelOpen(false)
  }

  if (typeof document === 'undefined') return null
  if (!floaterVisible) return null

  return createPortal(
    <div
      ref={floaterRoot}
      className="pointer-events-none fixed bottom-5 right-5 z-[var(--z-index-float)] flex flex-col items-end gap-2"
      role="status"
      aria-live="polite"
    >
      {panelOpen ? (
        <div className="pointer-events-auto w-[min(17.5rem,calc(100vw-2.5rem))] rounded-xl border border-[var(--border-color)] bg-[var(--bg-color-container)] p-3 shadow-lg">
          <p className="m-0 text-sm leading-snug text-[var(--text-color-primary)]">
            {statusLine}
          </p>
          {phase === 'ready' ? (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                className="inline-flex cursor-pointer items-center rounded-lg border-0 bg-[var(--brand-color-6)] px-3 py-1.5 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
                onClick={() => void applyElectronUpdate()}
              >
                {t('chatIm.appUpdate.updateNow')}
              </button>
              <button
                type="button"
                className="inline-flex cursor-pointer items-center rounded-lg border border-[var(--border-color)] bg-transparent px-3 py-1.5 text-sm text-[var(--text-color-primary)] hover:bg-[var(--bg-color-component-hover)]"
                onClick={onDismissLater}
              >
                {t('chatIm.appUpdate.later')}
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      <button
        type="button"
        className="pointer-events-auto relative flex h-12 w-12 cursor-pointer items-center justify-center rounded-full border border-[var(--border-color)] bg-[var(--bg-color-container)] text-[var(--text-color-primary)] shadow-md transition-transform hover:scale-[1.03] active:scale-[0.98] disabled:cursor-wait"
        aria-label={fabAriaLabel}
        title={fabAriaLabel}
        disabled={phase === 'applying'}
        onClick={onFabClick}
      >
        {fabBusy ? (
          <CwLoading type="spinner" size="small" />
        ) : (
          <CwIcon
            name="common--action--refresh-line"
            prefix="icon"
            size={1.25}
            className="text-[var(--brand-color-6)]"
          />
        )}
        {showReadyBadge ? (
          <span
            className="absolute right-0.5 top-0.5 h-2.5 w-2.5 rounded-full bg-[var(--success-color-6)] ring-2 ring-[var(--bg-color-container)]"
            aria-hidden="true"
          />
        ) : null}
      </button>
    </div>,
    document.body,
  )
}