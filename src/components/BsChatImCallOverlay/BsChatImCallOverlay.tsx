import { useCallback, useMemo } from 'react'
import { createPortal } from 'react-dom'
import { CwAvatar } from '../CwAvatar'
import { CwIcon } from '../CwIcon'
import { CHAT_DEFAULT_AVATAR_SRC } from '../../chatKit/constants/chatDefaultAvatar'
import {
  acceptIncomingCall,
  cancelOutgoingCall,
  hangUpCall,
  registerImCallLocalVideoElement,
  registerImCallRemoteAudioElement,
  registerImCallRemoteVideoElement,
  rejectIncomingCall,
  switchCallCamera,
  toggleCallCamera,
  toggleCallMainView,
  toggleCallMute,
  useImCallSession,
} from '../../chatKit/hooks/imCall/useImCallSession'
import { useChatImText } from '../../i18n/domains/chatIm'

/** 全屏通话浮层：语音 / 视频通话、振铃、接听与通话中控制（对应 vue-ui BsChatImCallOverlay） */

const FULL_SCREEN_VIDEO_CLASS =
  'absolute inset-0 z-[var(--z-index-above)] h-full w-full object-cover bg-[var(--scrim-base)]'
const PIP_VIDEO_CLASS =
  'absolute bottom-28 right-4 z-[var(--z-index-sticky)] h-36 w-28 cursor-pointer rounded-xl border border-white/20 object-cover shadow-lg transition-transform active:scale-[0.98]'

export default function BsChatImCallOverlay() {
  const t = useChatImText()
  const session = useImCallSession()

  // Vue 的 `watch(ref)` + `onMounted` / `onUnmounted` 等价物：回调 ref 在挂载 / 卸载时触发
  const remoteAudioRef = useCallback((el: HTMLAudioElement | null) => {
    registerImCallRemoteAudioElement(el)
  }, [])
  const remoteVideoRef = useCallback((el: HTMLVideoElement | null) => {
    registerImCallRemoteVideoElement(el)
  }, [])
  const localVideoRef = useCallback((el: HTMLVideoElement | null) => {
    registerImCallLocalVideoElement(el)
  }, [])

  const { phase, media, durationSec, statusText, isCameraOff, mainView } = session

  const visible = phase !== 'idle'
  const isVideoCall = media === 'video'
  const showVideoSurface = useMemo(
    () =>
      isVideoCall &&
      (phase === 'incoming' ||
        phase === 'outgoing' ||
        phase === 'connecting' ||
        phase === 'active'),
    [isVideoCall, phase],
  )

  const title = session.peerLabel || t('chatIm.call.titleFallback')

  const subtitle = useMemo(() => {
    if (phase === 'active') {
      const m = Math.floor(durationSec / 60)
      const s = durationSec % 60
      return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
    }
    return statusText
  }, [phase, durationSec, statusText])

  const acceptIcon =
    media === 'video' ? 'common--media--camera-filled' : 'common--user--phone-line-circle-line'

  const remoteVideoClass = mainView === 'remote' ? FULL_SCREEN_VIDEO_CLASS : PIP_VIDEO_CLASS
  const localVideoClass = mainView === 'local' ? FULL_SCREEN_VIDEO_CLASS : PIP_VIDEO_CLASS

  const remoteIsPip = mainView === 'local'
  const localIsPip = mainView === 'remote'

  const showInCallControls =
    phase === 'connecting' || phase === 'active' || (isVideoCall && phase === 'outgoing')

  function handlePrimaryAction(): void {
    if (phase === 'incoming') {
      acceptIncomingCall()
      return
    }
    if (phase === 'outgoing') {
      cancelOutgoingCall()
      return
    }
    hangUpCall()
  }

  function handleRejectAction(): void {
    if (phase === 'incoming') {
      rejectIncomingCall()
      return
    }
    hangUpCall()
  }

  function handlePipClick(isPip: boolean): void {
    if (!isPip) return
    toggleCallMainView()
  }

  if (typeof document === 'undefined' || !visible) return null

  return createPortal(
    <div
      className="fixed inset-0 z-[var(--z-index-modal)] flex flex-col items-center justify-between bg-[var(--scrim-base)] px-4 py-10 text-white sm:px-6"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <audio ref={remoteAudioRef} autoPlay playsInline className="sr-only" />

      {/* 视频通话：远端 / 本地可切换大屏与小窗 */}
      {showVideoSurface ? (
        <>
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            className={remoteVideoClass}
            onClick={() => handlePipClick(remoteIsPip)}
          />
          <video
            ref={localVideoRef}
            autoPlay
            playsInline
            muted
            className={`${localVideoClass} [transform:scaleX(-1)]`}
            style={{ opacity: session.hasLocalVideo ? 1 : 0.4 }}
            onClick={() => handlePipClick(localIsPip)}
          />
          {!session.hasLocalVideo ? (
            <p
              className={[
                'pointer-events-none absolute bottom-28 right-4 z-[var(--z-index-float)] flex h-36 w-28 items-center justify-center rounded-xl bg-black/40 px-2 text-center [font-size:var(--font-size-xs)] leading-snug text-white/70',
                localIsPip ? '' : 'inset-0 bottom-auto right-auto h-full w-full rounded-none',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              {isCameraOff ? t('chatIm.call.cameraOff') : t('chatIm.call.noCamera')}
            </p>
          ) : null}
          {!session.hasRemoteVideo && phase !== 'outgoing' ? (
            <p className="pointer-events-none absolute inset-0 z-[var(--z-index-above-high)] flex items-center justify-center text-sm text-white/50">
              {t('chatIm.common.waitingPeerVideo')}
            </p>
          ) : null}
          <div className="pointer-events-none absolute inset-x-0 top-0 z-[var(--z-index-sticky)] bg-gradient-to-b from-black/50 to-transparent px-6 pb-8 pt-10">
            <p className="m-0 text-lg font-medium">{title}</p>
            <p className="m-0 mt-1 text-sm text-white/70">{subtitle}</p>
          </div>
        </>
      ) : (
        /* 语音通话 / 视频振铃无预览：头像占位 */
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 pt-8">
          <CwAvatar
            text={title}
            fallbackSrc={CHAT_DEFAULT_AVATAR_SRC}
            shape="square"
            appearance="ring-bordered"
            size={5}
            className="bg-[var(--bg-color-secondarycomponent)] text-xl font-medium text-white"
          />
          <div className="text-center">
            <p className="m-0 text-xl font-medium">{title}</p>
            <p className="m-0 mt-2 text-sm text-white/70">{subtitle}</p>
          </div>
        </div>
      )}

      <div className="relative z-[var(--z-index-float)] flex w-full max-w-lg flex-wrap items-end justify-center gap-x-8 gap-y-4 pb-8">
        {phase === 'incoming' ? (
          <>
            <button
              type="button"
              className="flex flex-col items-center gap-2"
              onClick={handleRejectAction}
            >
              <span className="flex size-16 items-center justify-center rounded-full bg-[var(--error-color-6)]">
                <CwIcon
                  name="common--status--close-circle-filled"
                  prefix="icon"
                  size={1.75}
                  className="text-white"
                />
              </span>
              <span className="text-xs text-white/80">{t('chatIm.common.reject')}</span>
            </button>
            <button
              type="button"
              className="flex flex-col items-center gap-2"
              onClick={handlePrimaryAction}
            >
              <span className="flex size-16 items-center justify-center rounded-full bg-[var(--success-color-6)]">
                <CwIcon name={acceptIcon} prefix="icon" size={1.75} className="text-white" />
              </span>
              <span className="text-xs text-white/80">{t('chatIm.call.accept')}</span>
            </button>
          </>
        ) : (
          <>
            {isVideoCall && showInCallControls ? (
              <button
                type="button"
                className="flex flex-col items-center gap-2"
                onClick={() => switchCallCamera()}
              >
                <span className="flex size-14 items-center justify-center rounded-full bg-white/15">
                  <CwIcon
                    name="common--media--camera-line"
                    prefix="icon"
                    size={1.5}
                    className="text-white"
                  />
                </span>
                <span className="text-xs text-white/80">{t('chatIm.call.flipCamera')}</span>
              </button>
            ) : null}
            {isVideoCall && showInCallControls ? (
              <button
                type="button"
                className="flex flex-col items-center gap-2"
                onClick={() => toggleCallCamera()}
              >
                <span
                  className={[
                    'flex size-14 items-center justify-center rounded-full bg-white/15',
                    isCameraOff ? 'ring-2 ring-white/40' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  <CwIcon
                    name={
                      isCameraOff ? 'common--media--camera-line' : 'common--media--camera-filled'
                    }
                    prefix="icon"
                    size={1.5}
                  />
                </span>
                <span className="text-xs text-white/80">
                  {isCameraOff ? t('chatIm.call.cameraOn') : t('chatIm.call.cameraOffAction')}
                </span>
              </button>
            ) : null}
            {showInCallControls ? (
              <button
                type="button"
                className="flex flex-col items-center gap-2"
                onClick={() => toggleCallMute()}
              >
                <span
                  className={[
                    'flex size-14 items-center justify-center rounded-full bg-white/15',
                    session.isMuted ? 'ring-2 ring-white/40' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  <CwIcon name="chat--call--voice-line" prefix="icon" size={1.5} />
                </span>
                <span className="text-xs text-white/80">
                  {session.isMuted ? t('chatIm.call.unmute') : t('chatIm.call.mute')}
                </span>
              </button>
            ) : null}
            <button
              type="button"
              className="flex flex-col items-center gap-2"
              onClick={handlePrimaryAction}
            >
              <span className="flex size-16 items-center justify-center rounded-full bg-[var(--error-color-6)]">
                <CwIcon
                  name={
                    phase === 'outgoing'
                      ? 'common--status--close-circle-filled'
                      : 'common--status--stop-filled'
                  }
                  prefix="icon"
                  size={1.75}
                  className="text-white"
                />
              </span>
              <span className="text-xs text-white/80">
                {phase === 'outgoing' ? t('chatIm.common.cancel') : t('chatIm.call.hangUp')}
              </span>
            </button>
          </>
        )}
      </div>
    </div>,
    document.body,
  )
}