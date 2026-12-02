import { useEffect, useMemo, useState } from 'react'
import type { CwMediaMiniPlayerProps } from './types'
import './cw-media-mini-player.css'
import { useCommonDisplayText as useCwText } from '../../i18n/domains/commonDisplay'

export function CwMediaMiniPlayer({
  visible,
  title,
  artist = '',
  coverUrl = '',
  playing = false,
  duration = 0,
  position = 0,
  syncedAt = 0,
  openLabel = '',
  onOpen,
  onToggle,
  onPrevious,
  onNext,
  onClose,
}: CwMediaMiniPlayerProps) {
  const t = useCwText()

  const openLabelText = openLabel || t('commonDisplay.media.open')

  const [now, setNow] = useState(() => Date.now())

  /** 状态到达或显示态变化时重置基准时间 */
  useEffect(() => {
    setNow(Date.now())
  }, [visible, playing, syncedAt])

  /** 两次上报之间按播放速度插值，进度条不卡顿 */
  useEffect(() => {
    if (!(visible && playing)) return
    const timer = window.setInterval(() => {
      setNow(Date.now())
    }, 500)
    return () => {
      window.clearInterval(timer)
    }
  }, [visible, playing])

  const progressPercent = useMemo(() => {
    if (!duration) return 0
    const elapsed = playing && syncedAt ? Math.max(0, (now - syncedAt) / 1000) : 0
    return Math.min(100, ((position + elapsed) / duration) * 100)
  }, [duration, now, playing, position, syncedAt])

  if (!visible) return null

  return (
    <div className="cw-media-mini-player" role="region" aria-label={t('commonDisplay.media.regionLabel')}>
      <div className="cw-media-mini-player__row">
        <button
          type="button"
          className="cw-media-mini-player__body"
          aria-label={openLabelText}
          onClick={() => onOpen?.()}
        >
          <span className="cw-media-mini-player__cover">
            {coverUrl ? (
              <img src={coverUrl} alt="" />
            ) : (
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M12 3a7 7 0 0 0-7 7v5a3 3 0 0 0 3 3h1.5v-6H7v-2a5 5 0 0 1 10 0v2h-2.5v6H16a3 3 0 0 0 3-3v-5a7 7 0 0 0-7-7Z"
                />
              </svg>
            )}
          </span>
          <span className="cw-media-mini-player__meta">
            <span className="cw-media-mini-player__title">{title}</span>
            {artist ? <span className="cw-media-mini-player__artist">{artist}</span> : null}
          </span>
        </button>

        <div className="cw-media-mini-player__actions">
          <button
            type="button"
            className="cw-media-mini-player__icon-button"
            aria-label={t('commonDisplay.media.previous')}
            onClick={() => onPrevious?.()}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path fill="currentColor" d="M6 5h2v14H6zM20 5v14l-10-7z" />
            </svg>
          </button>
          <button
            type="button"
            className="cw-media-mini-player__icon-button cw-media-mini-player__icon-button--primary"
            aria-label={t(playing ? 'commonDisplay.media.pause' : 'commonDisplay.media.play')}
            onClick={() => onToggle?.()}
          >
            {playing ? (
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path fill="currentColor" d="M7 5h4v14H7zM13 5h4v14h-4z" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path fill="currentColor" d="M8 5v14l11-7z" />
              </svg>
            )}
          </button>
          <button
            type="button"
            className="cw-media-mini-player__icon-button"
            aria-label={t('commonDisplay.media.next')}
            onClick={() => onNext?.()}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path fill="currentColor" d="M16 5h2v14h-2zM4 5v14l10-7z" />
            </svg>
          </button>
          <button
            type="button"
            className="cw-media-mini-player__icon-button cw-media-mini-player__icon-button--muted"
            aria-label={t('commonDisplay.media.close')}
            onClick={() => onClose?.()}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="m6.4 5 5.6 5.6L17.6 5 19 6.4 13.4 12l5.6 5.6-1.4 1.4-5.6-5.6L6.4 19 5 17.6l5.6-5.6L5 6.4z"
              />
            </svg>
          </button>
        </div>
      </div>

      <div className="cw-media-mini-player__progress" aria-hidden="true">
        <span
          className="cw-media-mini-player__progress-fill"
          style={{ width: `${progressPercent}%` }}
        />
      </div>
    </div>
  )
}

export default CwMediaMiniPlayer