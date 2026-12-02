import { useEffect, useMemo, useRef } from 'react'
import { createPortal } from 'react-dom'
import { CwIcon } from '../CwIcon'
import { CwLoading } from '../CwLoading'
import { CwVoiceWaveform } from '../CwVoiceWaveform'
import { isPlaceholderAiChatSessionTitle } from '@zengchaowu/shared/functions/ai/aiChatSessionOps'
import { getAppTheme } from '@zengchaowu/shared/functions/dom/appTheme'
import { useAiChatUserText } from '../../i18n/domains/aiChatUser'
import type { RealtimeVoiceCallStatus, RealtimeVoiceCallTurn } from './types'

export interface BsAiChatVoiceCallOverlayProps {
  status: RealtimeVoiceCallStatus
  errorMessage: string
  muted: boolean
  levels: number[]
  turns: RealtimeVoiceCallTurn[]
  partialAssistant: string
  durationLabel: string
  /** 通话对象名称（一般为会话标题） */
  title?: string
  /**
   * 通话页固定深色底，系统栏图标需切换为浅色；退出时按应用当前主题还原。
   * 由宿主注入（桌面/Web 可不实现）。
   */
  applySystemBars?: (theme: 'light' | 'dark') => void
  /** 挂断 */
  onHangup?: () => void
  /** 静音 / 取消静音 */
  onToggleMute?: () => void
  /** 关闭通话浮层 */
  onClose?: () => void
}

/** 底部圆形按钮共用（静音 / 挂断）：颜色与尺寸由各自 class 追加 */
const VC_BTN_BASE =
  'flex cursor-pointer items-center justify-center rounded-full border-0 p-0 text-white transition-[background-color,opacity] duration-150 disabled:cursor-not-allowed disabled:opacity-40'

interface TranscriptItem {
  key: string
  text: string
  partial: boolean
}

function resolveSystemBarsTheme(): 'light' | 'dark' {
  return getAppTheme(document.documentElement)
}

/** 实时语音通话全屏浮层（挂 body，深色底） */
export default function BsAiChatVoiceCallOverlay({
  status,
  errorMessage,
  muted,
  levels,
  turns,
  partialAssistant,
  durationLabel,
  title = '',
  applySystemBars,
  onHangup,
  onToggleMute,
  onClose,
}: BsAiChatVoiceCallOverlayProps) {
  const t = useAiChatUserText()

  const scrollRef = useRef<HTMLDivElement | null>(null)

  const applySystemBarsRef = useRef(applySystemBars)
  applySystemBarsRef.current = applySystemBars

  useEffect(() => {
    applySystemBarsRef.current?.('dark')
    return () => {
      applySystemBarsRef.current?.(resolveSystemBarsTheme())
    }
  }, [])

  const transcriptItems = useMemo<TranscriptItem[]>(() => {
    // 上游 ASR 对用户侧转写准确度有限（重复叠加/幻觉）：通话界面只展示助手字幕
    const items: TranscriptItem[] = turns.map((turn, index) => ({
      key: `turn-${index}`,
      text: turn.text,
      partial: false,
    }))
    const assistantPartial = partialAssistant.trim()
    if (assistantPartial) {
      items.push({
        key: 'partial-assistant',
        text: assistantPartial,
        partial: true,
      })
    }
    return items
  }, [turns, partialAssistant])

  const statusText = useMemo(() => {
    switch (status) {
      case 'connecting':
        return t('aiChatUser.voiceCall.connecting')
      case 'active':
        return durationLabel
      case 'ending':
        return t('aiChatUser.voiceCall.ending')
      case 'ended':
        return t('aiChatUser.voiceCall.ended')
      case 'error':
        return errorMessage || t('aiChatUser.voiceCall.error')
      default:
        return t('aiChatUser.voiceCall.preparing')
    }
  }, [status, durationLabel, errorMessage, t])

  const waveformLevels = useMemo<number[] | undefined>(
    () => (status === 'active' && !muted ? levels : undefined),
    [status, muted, levels],
  )

  /** 占位标题（新对话）不展示 */
  const displayTitle = useMemo(() => {
    const trimmedTitle = title.trim()
    return isPlaceholderAiChatSessionTitle(trimmedTitle) ? '' : trimmedTitle
  }, [title])

  const canHangup = status === 'connecting' || status === 'active'
  const canClose = status === 'ended' || status === 'error' || status === 'idle'

  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [turns.length, partialAssistant, status])

  if (typeof document === 'undefined') return null

  return createPortal(
    <div
      className="fixed inset-0 z-[var(--z-index-toast)] flex flex-col overflow-hidden bg-neutral-900 text-white animate-vc-in motion-reduce:animate-none"
      role="dialog"
      aria-label={t('aiChatUser.voiceCall.aria')}
    >
      <div
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(170deg,theme(colors.neutral.800),theme(colors.neutral.900)_55%,theme(colors.neutral.950))]"
        aria-hidden="true"
      />

      {/* 结束/异常时右上角关闭 */}
      {canClose ? (
        <button
          type="button"
          className="absolute right-4 top-[calc(var(--app-safe-area-top)+0.75rem)] z-[var(--z-index-above-top)] flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border-0 bg-white/10 p-0 text-white/[0.82]"
          aria-label={t('aiChatUser.voiceCall.close')}
          onClick={(event) => {
            event.stopPropagation()
            onClose?.()
          }}
        >
          <CwIcon name="common--status--close-line" prefix="icon" size={1} />
        </button>
      ) : null}

      <div className="relative z-[var(--z-index-above)] flex h-full min-h-0 flex-col pt-[calc(var(--app-safe-area-top)+1rem)] pb-[calc(var(--app-safe-area-bottom)+1.75rem)]">
        {/* 顶部：标题（仅真实会话）与状态 */}
        <div className="flex shrink-0 flex-col items-center gap-1 px-6">
          {displayTitle ? (
            <p className="m-0 max-w-full truncate text-base font-medium tracking-[0.02em] text-white">
              {displayTitle}
            </p>
          ) : null}
          <span className="inline-flex items-center gap-1.5 text-xs tracking-[0.02em] text-white/60">
            {status === 'active' ? (
              <span
                className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-400 animate-vc-blink motion-reduce:animate-none"
                aria-hidden="true"
              />
            ) : null}
            {statusText}
          </span>
        </div>

        {/* 对话文字流 */}
        <div
          ref={scrollRef}
          className="mt-4 min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 [-webkit-overflow-scrolling:touch]"
        >
          <div className="mx-auto flex w-full max-w-[35rem] flex-col gap-3 pb-2">
            {transcriptItems.length === 0 ? (
              <p className="mb-0 mt-6 text-center text-sm leading-[1.6] text-white/40">
                {status === 'active'
                  ? t('aiChatUser.voiceCall.speakHint')
                  : t('aiChatUser.voiceCall.preparingHint')}
              </p>
            ) : null}
            {transcriptItems.map((item) => (
              <div key={item.key} className="flex w-full justify-start">
                <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-bl-[4px] bg-white/10 px-4 py-2.5 text-sm leading-[1.6] text-white/90">
                  {item.text}
                  {item.partial ? (
                    <span
                      className="ml-0.5 inline-block h-[1em] w-0.5 rounded-[1px] bg-current align-[-0.15em] animate-vc-caret motion-reduce:animate-none"
                      aria-hidden="true"
                    />
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 波形：仅在通话中且未静音、有真实电平时渲染，不再展示默认装饰波纹 */}
        <div
          className={[
            'mt-2 flex h-8 shrink-0 items-center justify-center px-10 transition-opacity duration-200',
            waveformLevels ? '' : 'opacity-0',
          ]
            .filter(Boolean)
            .join(' ')}
          aria-hidden="true"
        >
          {waveformLevels ? (
            <CwVoiceWaveform
              levels={waveformLevels}
              barCount={28}
              barWidth={3}
              barGap={4}
              height={2}
              barClass="rounded-full bg-white/80"
            />
          ) : null}
        </div>

        {/* 底部按钮 */}
        <div className="relative z-[var(--z-index-above-high)] flex shrink-0 items-start justify-center gap-14 px-6 pt-2">
          {!canClose ? (
            <>
              <div className="flex w-20 flex-col items-center gap-2">
                <button
                  type="button"
                  className={[
                    VC_BTN_BASE,
                    'h-16 w-16',
                    muted
                      ? 'bg-white text-neutral-950 enabled:hover:bg-white/90'
                      : 'bg-white/15 enabled:hover:bg-white/25',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  aria-label={
                    muted
                      ? t('aiChatUser.voiceCall.unmute')
                      : t('aiChatUser.voiceCall.mute')
                  }
                  disabled={status !== 'active'}
                  onClick={(event) => {
                    event.stopPropagation()
                    onToggleMute?.()
                  }}
                >
                  <CwIcon
                    name={
                      muted
                        ? 'common--media--volume-mute-line'
                        : 'common--media--volume-high-line'
                    }
                    prefix="icon"
                    size={1.75}
                  />
                </button>
                <span className="whitespace-nowrap text-xs leading-[1.2] text-white/60">
                  {muted
                    ? t('aiChatUser.voiceCall.muted')
                    : t('aiChatUser.voiceCall.mute')}
                </span>
              </div>

              <div className="flex w-20 flex-col items-center gap-2">
                {/* 结束中：保持按钮可见并显示加载，避免点击后像没反应 */}
                {status === 'ending' ? (
                  <button
                    type="button"
                    className={[
                      VC_BTN_BASE,
                      'h-16 w-16 cursor-wait bg-[var(--error-color-6)] opacity-60 shadow-lg',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    aria-label={t('aiChatUser.voiceCall.endingCall')}
                    disabled
                  >
                    <CwLoading type="spinner" size="small" />
                  </button>
                ) : canHangup ? (
                  <button
                    type="button"
                    className={[
                      VC_BTN_BASE,
                      'h-16 w-16 bg-[var(--error-color-6)] shadow-lg enabled:hover:bg-[var(--error-color-hover)]',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    aria-label={t('aiChatUser.voiceCall.hangup')}
                    onClick={(event) => {
                      event.stopPropagation()
                      onHangup?.()
                    }}
                  >
                    <CwIcon name="chat--call--voice-call-line" prefix="icon" size={1.75} />
                  </button>
                ) : null}
                <span className="whitespace-nowrap text-xs leading-[1.2] text-white/60">
                  {status === 'ending'
                    ? t('aiChatUser.voiceCall.ending')
                    : t('aiChatUser.voiceCall.hangup')}
                </span>
              </div>
            </>
          ) : (
            <button
              type="button"
              className="h-11 min-w-[10rem] cursor-pointer rounded-full border-0 bg-white px-8 text-sm font-medium text-neutral-950 hover:opacity-90"
              onClick={(event) => {
                event.stopPropagation()
                onClose?.()
              }}
            >
              {t('aiChatUser.voiceCall.done')}
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}