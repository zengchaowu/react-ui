import { createElement, useState } from 'react'
import type { GroupPickMember } from '@zengchaowu/shared/functions/im/imGroupPickMember'
import { memberPickerGridBreakpoints } from '@zengchaowu/ui-shared/constants/chat/memberPickerGrid'
import {
  chatDialogFooterActionsWrapClass,
  chatDialogFormWithFooterBodyClass,
  chatDialogFormWithFooterRootClass,
  chatDialogMobileContentClass,
} from '@zengchaowu/ui-shared/constants/chat/chatViewImLayoutClassnames'
import CwButton from '../CwButton/CwButton'
import CwGrid from '../CwGrid/CwGrid'
import CwInput from '../CwInput/CwInput'
import CwMemberGridCell from '../CwMemberGridCell/CwMemberGridCell'
import { showConfirmDialog } from '../CwConfirmDialog'
import { showDynamicDialog } from '../CwDynamicDialog'
import BsContactsMemberAddDialog from '../BsContactsMemberAddDialog/BsContactsMemberAddDialog'
import { showMessage } from '../../utils/appMessage'
import type { BsContactsMemberPickerDialogProps } from './types'
import { useChatImText as useCwText } from '../../i18n/domains/chatIm'

/** 新建会话「选成员」弹窗内容：会话名 + 已选成员网格 + 添加成员弹层 */
export default function BsContactsMemberPickerDialog({
  contacts,
  aiAgents = [],
  close,
  onSubmit,
  currentUserId,
}: BsContactsMemberPickerDialogProps) {
  const t = useCwText()

  const [conversationName, setConversationName] = useState('')
  const [pickedMembers, setPickedMembers] = useState<GroupPickMember[]>([])
  const [submitting, setSubmitting] = useState(false)

  async function removeMember(member: GroupPickMember) {
    const name =
      String(member.label ?? '').trim() || t('chatIm.contacts.fallbackMemberName')
    const ok = await showConfirmDialog({
      title: t('chatIm.contacts.removeMemberTitle'),
      message: t('chatIm.contacts.removeMemberMessage', { name }),
      confirmText: t('chatIm.contacts.delete'),
      cancelText: t('chatIm.common.cancel'),
      confirmType: 'danger',
    })
    if (ok !== 'confirm') return
    setPickedMembers((prev) => prev.filter((m) => m.userId !== member.userId))
  }

  function openAddDialog() {
    let closeAdd: () => void = () => {}
    const dialog = showDynamicDialog({
      component: createElement(BsContactsMemberAddDialog, {
        contacts,
        aiAgents,
        initialMembers: pickedMembers,
        currentUserId,
        close: () => closeAdd(),
        onConfirm: (members: GroupPickMember[]) => {
          setPickedMembers(members)
        },
      }),
      config: {
        body: { class: chatDialogFormWithFooterBodyClass },
        content: { class: chatDialogMobileContentClass },
        showCloseButton: true,
      },
    })
    closeAdd = () => dialog.close()
  }

  async function handleSubmit() {
    const name = conversationName.trim()
    if (!name) {
      showMessage(t('chatIm.contacts.conversationNameRequired'), 'warning')
      return
    }
    const memberIds = pickedMembers.map((m) => m.userId).filter(Boolean)
    if (memberIds.length === 0) {
      showMessage(t('chatIm.contacts.memberRequired'), 'warning')
      return
    }
    setSubmitting(true)
    try {
      const ok = await onSubmit(name, memberIds)
      if (ok) close()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className={chatDialogFormWithFooterRootClass}>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="flex flex-col gap-4">
          <div className="space-y-1.5">
            <div className="px-0.5 text-xs text-[var(--text-color-primary)]">
              {t('chatIm.contacts.conversationName')}
            </div>
            <CwInput
              value={conversationName}
              placeholder={t('chatIm.contacts.conversationNamePlaceholder')}
              clearable
              onChange={setConversationName}
              onKeyDown={(event) => {
                if (event.key !== 'Enter') return
                event.preventDefault()
                void handleSubmit()
              }}
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 px-0.5">
              <span className="text-xs text-[var(--text-color-primary)]">
                {t('chatIm.contacts.members')}
              </span>
              {pickedMembers.length > 0 ? (
                <span className="text-xs text-[var(--text-color-secondary)]">
                  {t('chatIm.contacts.selectedCount', {
                    count: pickedMembers.length,
                  })}
                </span>
              ) : null}
            </div>
            <CwGrid breakpoints={memberPickerGridBreakpoints} gutter={12} rowGap={12}>
              {pickedMembers.map((m) => (
                <CwMemberGridCell
                  key={m.userId}
                  label={m.label}
                  avatarUrl={m.avatarUrl}
                  onClick={() => void removeMember(m)}
                />
              ))}
              <CwMemberGridCell variant="add" onClick={openAddDialog} />
            </CwGrid>
          </div>
        </div>
      </div>

      <div className={['shrink-0', chatDialogFooterActionsWrapClass].join(' ')}>
        <CwButton
          type="default"
          variant="outline"
          size="medium"
          disabled={submitting}
          onClick={() => close()}
        >
          {t('chatIm.common.cancel')}
        </CwButton>
        <CwButton
          type="primary"
          size="medium"
          loading={submitting}
          onClick={() => void handleSubmit()}
        >
          {t('chatIm.contacts.createConversation')}
        </CwButton>
      </div>
    </div>
  )
}