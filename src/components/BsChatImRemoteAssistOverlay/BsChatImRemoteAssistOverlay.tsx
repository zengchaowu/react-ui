import { useCallback, useEffect, useMemo, useRef } from 'react'
import { createPortal } from 'react-dom'
import { CwAvatar } from '../CwAvatar'
import { CwIcon } from '../CwIcon'
import { CHAT_DEFAULT_AVATAR_SRC } from '../../chatKit/constants/chatDefaultAvatar'
import { readImCallProductName } from '../../chatKit/hooks/imCall/imCallRuntimeConfig'
import {
  keyboardEventToControlMessage,
  mouseEventToControlMessage,
} from '../../chatKit/hooks/imCall/imRemoteAssistControl'
import {
  acceptIncomingRemoteAssist,
  beginHostScreenShare,
  cancelOutgoingRemoteAssist,
  denyRemoteControl,
  endRemoteAssist,
  grantRemoteControl,
  imRemoteAssistSession,
  registerImRemoteAssistVideoElement,
  rejectIncomingRemoteAssist,
  requestRemoteControl,
  revokeRemoteControl,
  sendRemoteControlMessage,
  useImRemoteAssistSession,
} from '../../chatKit/hooks/imCall/useImRemoteAssistSession'
import { useChatImText } from '../../i18n/domains/chatIm'

/** 远程协助浮层：共享方等待选屏 / 共享中、观看方远程画面与远程控制（对应 vue-ui BsChatImRemoteAssistOverlay） */
export default function BsChatImRemoteAssistOverlay() {
  const t = useChatImText()
  const session = useImRemoteAssistSession()

  const productName = useMemo(() => readImCallProductName(), [])

  const remoteVideoRef = useRef<HTMLVideoElement | null>(null)
  const controlLayerRef = useRef<HTMLDivElement | null>(null)

  const setRemoteVideoRef = useCallback((el: HTMLVideoElement | null) => {
    remoteVideoRef.current = el
    registerImRemoteAssistVideoElement(el)
  }, [])

  const visible = session.phase !== 'idle'
  const title = session.peerLabel || t('chatIm.remoteAssist.titleFallback')

  const subtitle = useMemo(() => {
    if (session.phase === 'active') {
      const m = Math.floor(session.durationSec / 60)
      const s = session.durationSec % 60
      const time = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
      if (session.isHost) {
        return session.controlGranted
          ? t('chatIm.remoteAssist.sharingControlled', { time })
          : t('chatIm.remoteAssist.sharing', { time })
      }
      return session.controlGranted
        ? t('chatIm.remoteAssist.viewingControlled', { time })
        : t('chatIm.remoteAssist.viewing', { time })
    }
    return session.statusText
  }, [
    t,
    session.phase,
    session.durationSec,
    session.isHost,
    session.controlGranted,
    session.statusText,
  ])

  const showVideoSurface =
    session.isHost === false &&
    (session.phase === 'connecting' || session.phase === 'active')

  const viewerControlUnavailable =
    !session.isHost && session.hostRemoteControlAvailable === false

  const showHostWaiting =
    session.isHost &&
    !session.awaitingScreenPick &&
    (session.phase === 'connecting' || session.phase === 'active')

  const showScreenPick =
    session.isHost &&
    session.awaitingScreenPick &&
    !session.screenPickInProgress &&
    (session.phase === 'outgoing' ||
      session.phase === 'connecting' ||
      session.phase === 'active')

  function focusControlLayer(): void {
    controlLayerRef.current?.focus({ preventScroll: true })
  }

  // Vue `watch(() => controlGranted)`：授权后把焦点交给控制层，键盘事件才能收到
  useEffect(() => {
    if (!session.controlGranted) return
    controlLayerRef.current?.focus({ preventScroll: true })
  }, [session.controlGranted])

  function surfaceRect(): DOMRectReadOnly | null {
    const el = controlLayerRef.current ?? remoteVideoRef.current
    if (!el) return null
    return el.getBoundingClientRect()
  }

  function handlePrimaryAction(): void {
    if (session.phase === 'incoming') {
      acceptIncomingRemoteAssist()
      return
    }
    if (session.phase === 'outgoing') {
      cancelOutgoingRemoteAssist()
      return
    }
    endRemoteAssist()
  }

  function handleRejectAction(): void {
    if (session.phase === 'incoming') {
      rejectIncomingRemoteAssist()
      return
    }
    endRemoteAssist()
  }

  function handlePointerMove(event: MouseEvent): void {
    if (!imRemoteAssistSession.controlGranted) return
    const rect = surfaceRect()
    if (!rect) return
    const msg = mouseEventToControlMessage('mousemove', event, rect)
    if (msg) sendRemoteControlMessage(msg)
  }

  function handlePointerDown(event: MouseEvent): void {
    if (!imRemoteAssistSession.controlGranted) return
    const rect = surfaceRect()
    if (!rect) return
    const msg = mouseEventToControlMessage('mousedown', event, rect)
    if (msg) sendRemoteControlMessage(msg)
  }

  function handlePointerUp(event: MouseEvent): void {
    if (!imRemoteAssistSession.controlGranted) return
    const rect = surfaceRect()
    if (!rect) return
    const msg = mouseEventToControlMessage('mouseup', event, rect)
    if (msg) sendRemoteControlMessage(msg)
  }

  function handleWheel(event: WheelEvent): void {
    if (!imRemoteAssistSession.controlGranted) return
    event.preventDefault()
    const rect = surfaceRect()
    if (!rect) return
    const msg = mouseEventToControlMessage('wheel', event, rect)
    if (msg) sendRemoteControlMessage(msg)
  }

  // React 的 root wheel 监听是 passive 的，无法 preventDefault：改为在控制层挂原生非 passive 监听
  useEffect(() => {
    if (!session.controlGranted) return
    const el = controlLayerRef.current
    if (!el) return
    const listener = (event: WheelEvent) => handleWheel(event)
    el.addEventListener('wheel', listener, { passive: false })
    return () => el.removeEventListener('wheel', listener)
  }, [session.controlGranted])

  function handleKeyDown(event: KeyboardEvent): void {
    if (!imRemoteAssistSession.controlGranted) return
    event.preventDefault()
    sendRemoteControlMessage(keyboardEventToControlMessage('keydown', event))
  }

  function handleKeyUp(event: KeyboardEvent): void {
    if (!imRemoteAssistSession.controlGranted) return
    event.preventDefault()
    sendRemoteControlMessage(keyboardEventToControlMessage('keyup', event))
  }

  if (typeof document === 'undefined' || !visible) return null

  return createPortal(
    <div
      className="fixed inset-0 z-[var(--z-index-modal)] flex flex-col bg-[var(--scrim-base)] text-white"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      {/* 观看方：远端画面 + 可选控制层 */}
      {showVideoSurface ? (
        <div className="relative min-h-0 flex-1">
          <video
            ref={setRemoteVideoRef}
            autoPlay
            playsInline
            className={[
              'absolute inset-0 h-full w-full bg-black object-contain',
              session.controlGranted ? 'pointer-events-none' : '',
            ]
              .filter(Boolean)
              .join(' ')}
          />
          {session.controlGranted ? (
            <div
              ref={controlLayerRef}
              className="absolute inset-0 cursor-crosshair outline-none"
              tabIndex={0}
              onClick={focusControlLayer}
              onMouseMove={(event) => handlePointerMove(event.nativeEvent)}
              onMouseDown={(event) => handlePointerDown(event.nativeEvent)}
              onMouseUp={(event) => handlePointerUp(event.nativeEvent)}
              onKeyDown={(event) => handleKeyDown(event.nativeEvent)}
              onKeyUp={(event) => handleKeyUp(event.nativeEvent)}
            />
          ) : viewerControlUnavailable ? (
            <p className="pointer-events-none absolute inset-x-4 bottom-4 z-[var(--z-index-sticky)] rounded-lg bg-black/70 px-3 py-2 text-center text-xs text-amber-200/90">
              {t('chatIm.remoteAssist.browserShareHint', { product: productName })}
            </p>
          ) : null}
          {!session.hasRemoteVideo ? (
            <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-white/50">
              {t('chatIm.common.waitingPeerVideo')}
            </p>
          ) : null}
        </div>
      ) : showScreenPick ? (
        /* 共享方：等待选屏 */
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 px-6">
          <CwIcon name="common--window--win" prefix="icon" size={3} className="text-white/60" />
          <div className="text-center">
            <p className="m-0 text-lg font-medium">{t('chatIm.remoteAssist.screenPickTitle')}</p>
            <p className="m-0 mt-2 text-sm text-white/70">{subtitle}</p>
            <p className="m-0 mt-3 text-xs text-white/50">
              {t('chatIm.remoteAssist.screenPickHint')}
            </p>
          </div>
          <button
            type="button"
            className="mt-2 rounded-xl bg-[var(--success-color-6)] px-6 py-3 text-sm font-medium text-white"
            onClick={() => beginHostScreenShare()}
          >
            {t('chatIm.remoteAssist.screenPickAction')}
          </button>
        </div>
      ) : showHostWaiting ? (
        /* 共享方：已选屏 / 连接中 */
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 px-6">
          <CwIcon name="common--window--win" prefix="icon" size={3} className="text-white/60" />
          <div className="text-center">
            <p className="m-0 text-lg font-medium">{t('chatIm.remoteAssist.sharingTitle')}</p>
            <p className="m-0 mt-2 text-sm text-white/70">{subtitle}</p>
            {!session.hostCanInjectInput ? (
              <p className="m-0 mt-3 text-xs text-amber-200/90">
                {t('chatIm.remoteAssist.hostNoInputHint')}
              </p>
            ) : null}
          </div>
        </div>
      ) : (
        /* 振铃 / 等待 */
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 px-6 pt-8">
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

      {/* 顶栏 */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-[var(--z-index-sticky)] bg-gradient-to-b from-black/50 to-transparent px-6 pb-6 pt-10">
        <p className="m-0 text-lg font-medium">{title}</p>
        <p className="m-0 mt-1 text-sm text-white/70">{subtitle}</p>
      </div>

      {/* 控制请求横幅（共享方） */}
      {session.isHost && session.controlPending ? (
        <div className="absolute inset-x-4 top-24 z-[var(--z-index-float)] flex flex-wrap items-center justify-between gap-3 rounded-xl bg-black/70 px-4 py-3 backdrop-blur">
          <p className="m-0 text-sm">{t('chatIm.remoteAssist.controlRequest')}</p>
          <div className="flex gap-2">
            <button
              type="button"
              className="rounded-lg bg-white/15 px-3 py-1.5 text-sm"
              onClick={() => denyRemoteControl()}
            >
              {t('chatIm.common.reject')}
            </button>
            <button
              type="button"
              className="rounded-lg bg-[var(--success-color-6)] px-3 py-1.5 text-sm"
              onClick={() => grantRemoteControl()}
            >
              {t('chatIm.remoteAssist.allow')}
            </button>
          </div>
        </div>
      ) : null}

      {/* 底部操作 */}
      <div className="relative z-[var(--z-index-float)] flex w-full flex-wrap items-end justify-center gap-x-6 gap-y-4 px-4 pb-10 pt-4">
        {session.phase === 'incoming' ? (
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
                <CwIcon name="common--window--win" prefix="icon" size={1.75} className="text-white" />
              </span>
              <span className="text-xs text-white/80">
                {session.isHost
                  ? t('chatIm.remoteAssist.acceptShare')
                  : t('chatIm.remoteAssist.accept')}
              </span>
            </button>
          </>
        ) : (
          <>
            {!session.isHost &&
            session.phase === 'active' &&
            !session.controlGranted &&
            !viewerControlUnavailable ? (
              <button
                type="button"
                className="flex flex-col items-center gap-2"
                onClick={() => requestRemoteControl()}
              >
                <span className="flex size-14 items-center justify-center rounded-full bg-white/15">
                  <CwIcon name="common--window--win" prefix="icon" size={1.5} className="text-white" />
                </span>
                <span className="text-xs text-white/80">
                  {session.controlPending
                    ? t('chatIm.remoteAssist.waitingGrant')
                    : t('chatIm.remoteAssist.requestControl')}
                </span>
              </button>
            ) : null}
            {session.isHost && session.controlGranted ? (
              <button
                type="button"
                className="flex flex-col items-center gap-2"
                onClick={() => revokeRemoteControl()}
              >
                <span className="flex size-14 items-center justify-center rounded-full bg-amber-600/80">
                  <CwIcon
                    name="common--status--close-circle-filled"
                    prefix="icon"
                    size={1.5}
                    className="text-white"
                  />
                </span>
                <span className="text-xs text-white/80">
                  {t('chatIm.remoteAssist.revokeControl')}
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
                    session.phase === 'outgoing'
                      ? 'common--status--close-circle-filled'
                      : 'common--status--stop-filled'
                  }
                  prefix="icon"
                  size={1.75}
                  className="text-white"
                />
              </span>
              <span className="text-xs text-white/80">
                {session.phase === 'outgoing'
                  ? t('chatIm.common.cancel')
                  : t('chatIm.remoteAssist.end')}
              </span>
            </button>
          </>
        )}
      </div>
    </div>,
    document.body,
  )
}