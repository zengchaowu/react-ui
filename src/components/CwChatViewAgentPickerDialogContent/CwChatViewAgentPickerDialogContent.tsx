import { useEffect, useRef, useState } from 'react'
import type { ImAiChatAgentOption } from '@zengchaowu/shared/types/im-ai-agent'
import { memberPickerGridBreakpoints } from '@zengchaowu/ui-shared/constants/chat/memberPickerGrid'
import CwAvatar from '../CwAvatar/CwAvatar'
import CwGrid from '../CwGrid/CwGrid'
import CwIcon from '../CwIcon/CwIcon'
import CwLoading from '../CwLoading/CwLoading'
import CwTooltip from '../CwTooltip/CwTooltip'
import { CHAT_DEFAULT_AVATAR_SRC } from '../../chatKit/constants/chatDefaultAvatar'
import { showMessage } from '../../utils/appMessage'
import { useCommonChatShellText as useCwText } from '../../i18n/domains/commonChatShell'
import { translateCwText } from '../../i18n'
import type { CwChatViewAgentPickerDialogContentProps } from './types'

/** 新建会话「选 Agent」弹窗内容：挂载即拉取选项，空列表提示后交由父级关闭 */
export default function CwChatViewAgentPickerDialogContent({
  submitting,
  loadAgents,
  onLoaded,
  onEmpty,
  onPick,
}: CwChatViewAgentPickerDialogContentProps) {
  const t = useCwText()

  const [loading, setLoading] = useState(true)
  const [options, setOptions] = useState<ImAiChatAgentOption[]>([])

  const callbacksRef = useRef({ loadAgents, onLoaded, onEmpty })
  callbacksRef.current = { loadAgents, onLoaded, onEmpty }
  const didLoadRef = useRef(false)

  useEffect(() => {
    if (didLoadRef.current) return
    didLoadRef.current = true

    let cancelled = false
    void (async () => {
      let rows: ImAiChatAgentOption[] = []
      try {
        rows = await callbacksRef.current.loadAgents()
      } catch {
        rows = []
      }
      if (cancelled) return
      setOptions(rows)
      setLoading(false)
      callbacksRef.current.onLoaded?.(rows)
      if (rows.length === 0) {
        showMessage(translateCwText('commonChatShell.agentPicker.empty'), 'warning')
        callbacksRef.current.onEmpty?.()
      }
    })()

    return () => {
      cancelled = true
    }
    // 等价 Vue `onMounted`：仅挂载时拉取一次
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (loading) {
    return (
      <div className="flex min-h-[12.5rem] items-center justify-center">
        <CwLoading type="spinner" size="medium" />
      </div>
    )
  }

  if (options.length === 0) {
    return (
      <div className="flex min-h-[7.5rem] items-center justify-center text-sm text-[var(--text-color-secondary)]">
        {t('commonChatShell.agentPicker.empty')}
      </div>
    )
  }

  return (
    <div className="max-h-[min(32.5rem,68vh)] overflow-y-auto">
      <CwGrid
        breakpoints={memberPickerGridBreakpoints}
        columns={3}
        gutter={10}
        rowGap={10}
        wrap
      >
        {options.map((option) => (
          <div
            key={option.userId}
            className="group relative min-w-0 overflow-visible rounded-xl border border-[var(--border-color)] bg-[var(--bg-color-container)] p-2 transition-colors hover:bg-[var(--bg-color-component-hover)]"
          >
            <CwTooltip
              content={
                (option.bio && option.bio.trim()) ||
                t('commonChatShell.agentPicker.noBio')
              }
              placement="top"
              showDelay={150}
              className="absolute right-0 top-0 z-[var(--z-index-sticky)] inline-flex shrink-0 items-center"
              triggerSlot={
                <button
                  type="button"
                  className="flex h-7 w-7 items-center justify-center rounded-tr-xl text-[var(--text-color-secondary)] transition-colors group-hover:text-[var(--text-color-primary)] hover:text-[var(--text-color-primary)]"
                  aria-label={t('commonChatShell.agentPicker.viewBio')}
                >
                  <CwIcon
                    name="common--status--info-line"
                    prefix="icon"
                    className="pointer-events-none shrink-0"
                    size={1}
                  />
                </button>
              }
            />
            <button
              type="button"
              className="flex w-full flex-col items-center justify-center gap-2 rounded-lg px-1 pt-1 text-center disabled:opacity-50"
              disabled={submitting}
              onClick={() => onPick?.(option.userId)}
            >
              <CwAvatar
                className="shrink-0"
                src={option.avatarUrl?.trim() || CHAT_DEFAULT_AVATAR_SRC}
                fallbackSrc={CHAT_DEFAULT_AVATAR_SRC}
                text={option.displayName || option.userId}
                shape="square"
                appearance="ring-bordered"
                size={3}
              />
              <div
                className="w-full truncate [font-size:var(--font-size-caption)] text-[var(--text-color-primary)]"
                title={option.displayName || option.userId}
              >
                {option.displayName || option.userId}
              </div>
            </button>
          </div>
        ))}
      </CwGrid>
    </div>
  )
}