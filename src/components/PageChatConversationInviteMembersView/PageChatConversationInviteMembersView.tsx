import { useCallback, useEffect, useMemo, useRef } from 'react'
import { APP_PAGE_FOOTER_SAFE_BOTTOM_CLASS } from '@zengchaowu/ui-shared/constants/appSafeAreaClasses'
import { chatConversationManagePageClass } from '@zengchaowu/shared/constants/chat/chatConversationManageCellGroupStyles'
import {
  contactsInviteMembersSectionLabelClass,
  contactsWeChatSectionGapClass,
} from '@zengchaowu/ui-shared/constants/chat/contactsViewWeChatStyles'
import type { ImContact } from '@zengchaowu/shared/types/im-contact'
import type { ContactIndexBarLetter } from '@zengchaowu/shared/functions/im/imContactIndexLetter'
import { CwButton } from '../CwButton'
import { CwDiv } from '../CwDiv'
import type { CwDivHandle } from '../CwDiv'
import { CwEmptyState } from '../CwEmptyState'
import { CwLoading } from '../CwLoading'
import { CwSearchBar } from '../CwSearchBar'
import CwChatMobileSubPage from '../CwChatMobileSubPage/CwChatMobileSubPage'
import BsContactsViewContactRow from '../BsContactsViewContactRow/BsContactsViewContactRow'
import BsContactsViewIndexBar from '../BsContactsViewIndexBar/BsContactsViewIndexBar'
import { useConversationInviteMembersPicker } from '../../chatKit/hooks/conversation/useConversationInviteMembersPicker'
import { useCommonText as useCwText } from '../../i18n/domains/common'

export interface PageChatConversationInviteMembersViewProps {
  excludeUserIds: readonly string[]
  submitting?: boolean
  /** 当前用户 id（app 侧 `getAuthSub()`，未登录为 null） */
  currentUserId: string | null
  /** 加载联系人列表（app 侧 apis/im + lib/imContacts 组装） */
  loadContacts: () => Promise<ImContact[]>
  /** 返回（对应 Vue `back` 事件） */
  onBack?: () => void
  /** 确认添加（对应 Vue `confirm` 事件） */
  onConfirm?: (userIds: string[]) => void
}

/** 会话「添加成员」页：通讯录选择 + 字母索引 + 底部提交 */
export default function PageChatConversationInviteMembersView({
  excludeUserIds,
  submitting = false,
  currentUserId,
  loadContacts,
  onBack,
  onConfirm,
}: PageChatConversationInviteMembersViewProps) {
  const t = useCwText()

  const {
    loading,
    query,
    setQuery,
    filtered,
    pinnedList,
    letterGroups,
    indexActiveLetters,
    activeIndexLetter,
    setActiveIndexLetter,
    isSearching,
    selectedCount,
    canSubmit,
    labelForContact,
    avatarForContact,
    isContactSelected,
    toggleContact,
    selectedUserIdsList,
  } = useConversationInviteMembersPicker({
    excludeUserIds,
    currentUserId,
    loadContacts,
  })

  const divRef = useRef<CwDivHandle | null>(null)
  const activeIndexLetterRef = useRef<ContactIndexBarLetter | null>(null)
  activeIndexLetterRef.current = activeIndexLetter

  const navTitle = useMemo(
    () =>
      selectedCount > 0
        ? t('common.conversationInviteMembers.titleWithCount', { count: selectedCount })
        : t('common.conversationInviteMembers.title'),
    [selectedCount, t],
  )

  const emptyTexts = useMemo(
    () => ({
      defaultMessage: isSearching
        ? t('common.conversationInviteMembers.noMatch')
        : t('common.conversationInviteMembers.empty'),
    }),
    [isSearching, t],
  )

  function onConfirmClick() {
    if (!canSubmit || submitting) return
    onConfirm?.(selectedUserIdsList())
  }

  const scrollToIndexLetter = useCallback(
    (letter: ContactIndexBarLetter) => {
      if (!indexActiveLetters.has(letter)) return
      setActiveIndexLetter(letter)
      const viewport = divRef.current?.viewport ?? null
      const target = viewport?.querySelector(`[data-contact-index-letter="${letter}"]`)
      if (target instanceof HTMLElement && viewport) {
        viewport.scrollTo({ top: target.offsetTop, behavior: 'smooth' })
      }
      window.setTimeout(() => {
        if (activeIndexLetterRef.current === letter) setActiveIndexLetter(null)
      }, 600)
    },
    [indexActiveLetters, setActiveIndexLetter],
  )

  // 列表数据量变化后重算滚动条（对应 Vue watch 三个长度 + nextTick）
  useEffect(() => {
    divRef.current?.remeasure()
  }, [filtered.length, letterGroups.length, pinnedList.length])

  return (
    <CwChatMobileSubPage
      title={navTitle}
      pageClass={chatConversationManagePageClass}
      onBack={() => onBack?.()}
    >
      <div className="flex h-full min-h-0 flex-col">
        <div className="shrink-0 px-3 py-2">
          <CwSearchBar
            value={query}
            placeholder={t('common.conversationInviteMembers.searchPlaceholder')}
            showButton={false}
            onChange={setQuery}
          />
        </div>

        <div className="relative min-h-0 flex-1">
          <CwDiv ref={divRef} className="min-h-0 h-full w-full pr-6">
            {loading ? (
              <div className="flex min-h-[13.75rem] flex-col items-center justify-center gap-4 px-4 py-8 text-center text-[var(--text-color-secondary)]">
                <CwLoading type="spinner" size="medium" />
                <span className="text-sm">
                  {t('common.conversationInviteMembers.loading')}
                </span>
              </div>
            ) : filtered.length === 0 ? (
              <CwEmptyState size="small" appearance="panel" texts={emptyTexts} />
            ) : (
              <>
                {pinnedList.length > 0 && !isSearching ? (
                  <>
                    <div className={contactsInviteMembersSectionLabelClass}>
                      {t('common.conversationInviteMembers.starredFriends')}
                    </div>
                    {pinnedList.map((contact) => (
                      <BsContactsViewContactRow
                        key={`pin-${contact.id}`}
                        density="compact"
                        contact={contact}
                        label={labelForContact(contact)}
                        avatarUrl={avatarForContact(contact)}
                        selected={isContactSelected(contact)}
                        showSelectIndicator
                        onClick={() => toggleContact(contact)}
                      />
                    ))}
                  </>
                ) : null}

                {isSearching ? (
                  <>
                    {filtered.map((contact) => (
                      <BsContactsViewContactRow
                        key={contact.id}
                        density="compact"
                        contact={contact}
                        label={labelForContact(contact)}
                        avatarUrl={avatarForContact(contact)}
                        selected={isContactSelected(contact)}
                        showSelectIndicator
                        onClick={() => toggleContact(contact)}
                      />
                    ))}
                  </>
                ) : (
                  <>
                    {letterGroups.map((group, groupIndex) => (
                      <section
                        key={group.letter}
                        data-contact-index-letter={group.letter}
                      >
                        {groupIndex > 0 || pinnedList.length > 0 ? (
                          <div className={contactsWeChatSectionGapClass} />
                        ) : null}
                        <div className={contactsInviteMembersSectionLabelClass}>
                          {group.letter}
                        </div>
                        {group.items.map((contact) => (
                          <BsContactsViewContactRow
                            key={contact.id}
                            density="compact"
                            contact={contact}
                            label={labelForContact(contact)}
                            avatarUrl={avatarForContact(contact)}
                            selected={isContactSelected(contact)}
                            showSelectIndicator
                            onClick={() => toggleContact(contact)}
                          />
                        ))}
                      </section>
                    ))}
                  </>
                )}
              </>
            )}
          </CwDiv>

          {!loading && !isSearching && letterGroups.length > 0 ? (
            <BsContactsViewIndexBar
              density="compact"
              activeLetters={indexActiveLetters}
              activeLetter={activeIndexLetter}
              onSelect={scrollToIndexLetter}
            />
          ) : null}
        </div>

        <div
          className={[
            'flex shrink-0 justify-center px-4 pt-2',
            APP_PAGE_FOOTER_SAFE_BOTTOM_CLASS,
          ]
            .filter(Boolean)
            .join(' ')}
        >
          <CwButton
            type="primary"
            disabled={!canSubmit}
            loading={submitting}
            className="w-[11.25rem] max-w-full justify-center"
            onClick={onConfirmClick}
          >
            {selectedCount > 0
              ? t('common.conversationInviteMembers.addWithCount', { count: selectedCount })
              : t('common.conversationInviteMembers.add')}
          </CwButton>
        </div>
      </div>
    </CwChatMobileSubPage>
  )
}