import { useMemo } from 'react'
import CwAvatar from '../CwAvatar/CwAvatar'
import CwButton from '../CwButton/CwButton'
import CwGrid from '../CwGrid/CwGrid'
import { CHAT_DEFAULT_AVATAR_SRC } from '../../chatKit/constants/chatDefaultAvatar'
import { isImAiAgentAccount } from '@zengchaowu/shared/functions/im/imAccountKind'
import { chatDialogFooterActionsWrapClass } from '@zengchaowu/ui-shared/constants/chat/chatViewImLayoutClassnames'
import { memberPickerGridBreakpoints } from '@zengchaowu/ui-shared/constants/chat/memberPickerGrid'
import type { BsProjectLeadAgentPickerDialogContentProps } from './types'
import { useCodeWorkspaceText as useCwText } from '../../i18n/domains/codeWorkspace'

/** 项目负责人智能体选择（等价 Vue `BsProjectLeadAgentPickerDialogContent`） */
export default function BsProjectLeadAgentPickerDialogContent({
  members,
  currentLeadUserId,
  submitting,
  onPick,
  onClear,
}: BsProjectLeadAgentPickerDialogContentProps) {
  const t = useCwText()

  const showClearLead = typeof onClear === 'function'

  const selectableAgents = useMemo(
    () =>
      (members ?? []).filter((m) => {
        const uid = String(m.id ?? '').trim()
        if (!uid) return false
        if (isImAiAgentAccount(m.accountKind)) return true
        return m.type === 'agent'
      }),
    [members],
  )

  async function pick(userId: string) {
    if (submitting) return
    await onPick(userId)
  }

  async function clearLead() {
    if (submitting || !onClear) return
    await onClear()
  }

  return (
    <div className="flex w-full flex-col">
      {selectableAgents.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-4 text-center text-sm text-[var(--text-color-secondary)]">
          <p className="m-0">{t('codeWorkspace.leadAgentPicker.empty')}</p>
          <p className="m-0 text-xs text-[var(--text-color-placeholder)]">
            {t('codeWorkspace.leadAgentPicker.emptyHint')}
          </p>
        </div>
      ) : (
        <div className="max-h-[min(28rem,60vh)] overflow-y-auto">
          <CwGrid
            breakpoints={memberPickerGridBreakpoints}
            columns={3}
            gutter={10}
            rowGap={10}
            wrap
          >
            {selectableAgents.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={[
                  'flex w-full flex-col items-center gap-2 rounded-xl border p-2 transition-colors disabled:opacity-50',
                  opt.id === currentLeadUserId
                    ? 'border-[var(--brand-color-6)] bg-[var(--button-brand-tint-active-bg)]'
                    : 'border-[var(--border-color)] bg-[var(--bg-color-container)] hover:bg-[var(--bg-color-component-hover)]',
                ].join(' ')}
                disabled={submitting}
                onClick={() => void pick(opt.id)}
              >
                <CwAvatar
                  className="shrink-0"
                  src={opt.avatar?.trim() || CHAT_DEFAULT_AVATAR_SRC}
                  fallbackSrc={CHAT_DEFAULT_AVATAR_SRC}
                  text={opt.name || opt.id}
                  shape="square"
                  appearance="ring-bordered"
                  size={3}
                />
                <span
                  className="w-full truncate text-center [font-size:var(--font-size-caption)] text-[var(--text-color-primary)]"
                  title={opt.name || opt.id}
                >
                  {opt.name || opt.id}
                </span>
              </button>
            ))}
          </CwGrid>
        </div>
      )}
      {showClearLead ? (
        <div className={[chatDialogFooterActionsWrapClass, 'mt-3'].join(' ')}>
          <CwButton
            type="default"
            variant="outline"
            size="medium"
            disabled={submitting}
            onClick={() => void clearLead()}
          >
            {t('codeWorkspace.leadAgentPicker.clear')}
          </CwButton>
        </div>
      ) : null}
    </div>
  )
}