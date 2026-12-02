import { useMemo, useState } from 'react'
import type { ImContact } from '@zengchaowu/shared/types/im-contact'
import {
  imContactAvatarUrl,
  imContactPeerUserId,
} from '@zengchaowu/shared/functions/im/imContactDisplay'
import {
  labelForImContact,
  membersFromUserIds,
  selectionUserIdsFromMembers,
  type GroupPickMember,
} from '@zengchaowu/shared/functions/im/imGroupPickMember'
import { memberPickerGridBreakpoints } from '@zengchaowu/ui-shared/constants/chat/memberPickerGrid'
import {
  chatDialogFooterActionsWrapClass,
  chatDialogFormWithFooterRootClass,
} from '@zengchaowu/ui-shared/constants/chat/chatViewImLayoutClassnames'
import CwButton from '../CwButton/CwButton'
import CwEmptyState from '../CwEmptyState/CwEmptyState'
import CwGrid from '../CwGrid/CwGrid'
import CwTabsStrip from '../CwTabsStrip/CwTabsStrip'
import CwMemberGridCell from '../CwMemberGridCell/CwMemberGridCell'
import type { BsContactsMemberAddDialogProps } from './types'
import { useChatImText as useCwText } from '../../i18n/domains/chatIm'

type MemberAddTab = 'agent' | 'contacts'

/** 选成员弹窗：Agent / 通讯录两个 Tab，勾选后回传成员列表 */
export default function BsContactsMemberAddDialog({
  contacts,
  aiAgents,
  initialMembers,
  close,
  onConfirm,
  currentUserId,
}: BsContactsMemberAddDialogProps) {
  const t = useCwText()

  const me = String(currentUserId ?? '').trim() || null

  const [activeTab, setActiveTab] = useState<MemberAddTab>('agent')
  const [selectedUserIds, setSelectedUserIds] = useState<Set<string>>(() =>
    selectionUserIdsFromMembers(initialMembers),
  )

  const tabItems = useMemo(
    () => [
      { label: 'Agent', value: 'agent' },
      { label: t('chatIm.contacts.tabContacts'), value: 'contacts' },
    ],
    [t],
  )

  const selectableContacts = useMemo(() => contacts ?? [], [contacts])

  const selectableAgents = useMemo(
    () =>
      (aiAgents ?? []).filter((a) => {
        const uid = String(a.userId ?? '').trim()
        return uid && (!me || uid !== me)
      }),
    [aiAgents, me],
  )

  function toggleUserId(userId: string) {
    const uid = String(userId ?? '').trim()
    if (!uid) return
    setSelectedUserIds((prev) => {
      const next = new Set(prev)
      if (next.has(uid)) next.delete(uid)
      else next.add(uid)
      return next
    })
  }

  function toggleContact(c: ImContact) {
    toggleUserId(imContactPeerUserId(c, me))
  }

  function isContactSelected(c: ImContact): boolean {
    const uid = imContactPeerUserId(c, me)
    return uid.length > 0 && selectedUserIds.has(uid)
  }

  function isAgentSelected(userId: string): boolean {
    const uid = String(userId ?? '').trim()
    return uid.length > 0 && selectedUserIds.has(uid)
  }

  function confirm() {
    const members: GroupPickMember[] = membersFromUserIds(
      selectedUserIds,
      selectableContacts,
      selectableAgents,
      me,
    )
    onConfirm(members)
    close()
  }

  return (
    <div className={chatDialogFormWithFooterRootClass}>
      <CwTabsStrip
        value={activeTab}
        items={tabItems}
        size="medium"
        equalWidth
        onChange={(_index, value) => {
          if (value === 'agent' || value === 'contacts') setActiveTab(value)
        }}
      />

      {activeTab === 'agent' ? (
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {selectableAgents.length === 0 ? (
            <CwEmptyState
              size="small"
              texts={{ defaultMessage: t('chatIm.contacts.emptyAgents') }}
            />
          ) : (
            <CwGrid
              breakpoints={memberPickerGridBreakpoints}
              gutter={12}
              rowGap={12}
            >
              {selectableAgents.map((a) => (
                <CwMemberGridCell
                  key={a.userId}
                  label={a.displayName || a.userId}
                  avatarUrl={a.avatarUrl}
                  selected={isAgentSelected(a.userId)}
                  onClick={() => toggleUserId(a.userId)}
                />
              ))}
            </CwGrid>
          )}
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {selectableContacts.length === 0 ? (
            <CwEmptyState
              size="small"
              texts={{ defaultMessage: t('chatIm.contacts.emptyContacts') }}
            />
          ) : (
            <CwGrid
              breakpoints={memberPickerGridBreakpoints}
              gutter={12}
              rowGap={12}
            >
              {selectableContacts.map((c) => (
                <CwMemberGridCell
                  key={c.id}
                  label={labelForImContact(c)}
                  avatarUrl={imContactAvatarUrl(c)}
                  selected={isContactSelected(c)}
                  onClick={() => toggleContact(c)}
                />
              ))}
            </CwGrid>
          )}
        </div>
      )}

      <div className={['shrink-0', chatDialogFooterActionsWrapClass].join(' ')}>
        <CwButton
          type="default"
          variant="outline"
          size="medium"
          onClick={() => close()}
        >
          {t('chatIm.common.cancel')}
        </CwButton>
        <CwButton type="primary" size="medium" onClick={confirm}>
          {t('chatIm.common.confirm')}
        </CwButton>
      </div>
    </div>
  )
}