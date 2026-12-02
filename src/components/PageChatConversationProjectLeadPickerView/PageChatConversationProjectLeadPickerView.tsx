import { useMemo } from 'react'
import { APP_PAGE_SCROLL_SAFE_BOTTOM_CLASS } from '@zengchaowu/ui-shared/constants/appSafeAreaClasses'
import { chatConversationManagePageClass } from '@zengchaowu/shared/constants/chat/chatConversationManageCellGroupStyles'
import { isImAiAgentAccount } from '@zengchaowu/shared/functions/im/imAccountKind'
import type { ImConversationMemberProfile } from '@zengchaowu/shared/types/chat/imConversationMemberProfile'
import { CwAvatar } from '../CwAvatar'
import { CwCell } from '../CwCell/CwCell'
import { CwCellGroup } from '../CwCell/CwCellGroup'
import { CwIcon } from '../CwIcon'
import { CwLoading } from '../CwLoading'
import CwChatMobileSubPage from '../CwChatMobileSubPage/CwChatMobileSubPage'
import { CHAT_DEFAULT_AVATAR_SRC } from '../../chatKit/constants/chatDefaultAvatar'
import { useCommonText as useCwText } from '../../i18n/domains/common'

export interface PageChatConversationProjectLeadPickerViewProps {
  members: readonly ImConversationMemberProfile[]
  currentLeadUserId?: string | null
  submitting?: boolean
  canClear?: boolean
  /** 返回（对应 Vue `back` 事件） */
  onBack?: () => void
  /** 选择负责人（对应 Vue `pick` 事件） */
  onPick?: (userId: string) => void
  /** 清除负责人（对应 Vue `clear` 事件） */
  onClear?: () => void
}

/** 项目群负责人选择页：只列出会话内的 AI 智能体成员 */
export default function PageChatConversationProjectLeadPickerView({
  members,
  currentLeadUserId,
  submitting = false,
  canClear = false,
  onBack,
  onPick,
  onClear,
}: PageChatConversationProjectLeadPickerViewProps) {
  const t = useCwText()

  const selectableAgents = useMemo(
    () =>
      (members ?? []).filter((member) => {
        const uid = String(member.id ?? '').trim()
        if (!uid) return false
        if (isImAiAgentAccount(member.accountKind)) return true
        return member.type === 'agent'
      }),
    [members],
  )

  const currentLeadId = String(currentLeadUserId ?? '').trim()

  function isSelected(userId: string) {
    return currentLeadId.length > 0 && currentLeadId === userId
  }

  function handlePick(userId: string) {
    if (submitting || isSelected(userId)) return
    onPick?.(userId)
  }

  function handleClear() {
    if (submitting || !canClear) return
    onClear?.()
  }

  return (
    <CwChatMobileSubPage
      title={t('common.projectLeadPicker.title')}
      pageClass={chatConversationManagePageClass}
      onBack={() => onBack?.()}
    >
      <div
        className={[
          'relative flex min-h-0 flex-1 flex-col overflow-y-auto pt-2',
          APP_PAGE_SCROLL_SAFE_BOTTOM_CLASS,
        ]
          .filter(Boolean)
          .join(' ')}
      >
        {submitting ? (
          <div className="pointer-events-none absolute inset-0 z-[var(--z-index-above-high)] flex items-center justify-center bg-[var(--chat-message-area-bg)]/60">
            <CwLoading type="spinner" size="medium" />
          </div>
        ) : null}

        {selectableAgents.length === 0 ? (
          <div className="px-4 py-6 text-center text-sm text-[var(--text-color-secondary)]">
            <p className="m-0">{t('common.projectLeadPicker.empty')}</p>
            <p className="m-0 mt-2 text-xs text-[var(--text-color-placeholder)]">
              {t('common.projectLeadPicker.emptyHint')}
            </p>
          </div>
        ) : (
          <>
            <CwCellGroup appearance="inset-group">
              {selectableAgents.map((agent, index) => (
                <CwCell
                  key={agent.id}
                  clickable={!submitting}
                  showArrow={false}
                  showUnderline={index < selectableAgents.length - 1}
                  onClick={() => handlePick(agent.id)}
                  titleSlot={
                    <div className="flex min-w-0 items-center gap-3">
                      <CwAvatar
                        className="shrink-0"
                        src={agent.avatar?.trim() || undefined}
                        fallbackSrc={CHAT_DEFAULT_AVATAR_SRC}
                        text={agent.name || agent.id}
                        shape="square"
                        appearance="ring-bordered"
                        size={2.25}
                      />
                      <span className="min-w-0 truncate [font-size:var(--font-size-body)] text-[var(--text-color-primary)]">
                        {agent.name || agent.id}
                      </span>
                    </div>
                  }
                  rightSlot={
                    isSelected(agent.id) ? (
                      <CwIcon
                        name="common--status--select-line"
                        prefix="icon"
                        className="shrink-0 text-[var(--brand-color-6)]"
                        size={1.125}
                      />
                    ) : undefined
                  }
                />
              ))}
            </CwCellGroup>

            {canClear ? (
              <CwCellGroup appearance="inset-group">
                <CwCell
                  clickable={!submitting}
                  showArrow={false}
                  showUnderline={false}
                  onClick={handleClear}
                  titleSlot={
                    <span className="text-[var(--error-color-6)]">
                      {t('common.projectLeadPicker.clear')}
                    </span>
                  }
                />
              </CwCellGroup>
            ) : null}
          </>
        )}
      </div>
    </CwChatMobileSubPage>
  )
}