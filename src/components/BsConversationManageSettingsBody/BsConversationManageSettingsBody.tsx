import { APP_PAGE_SCROLL_SAFE_BOTTOM_CLASS } from '@zengchaowu/ui-shared/constants/appSafeAreaClasses'
import { projectBindingsSummary } from '@zengchaowu/shared/functions/im/imCodeProjectPath'
import { chatConversationManageMemberSectionClass } from '@zengchaowu/shared/constants/chat/chatConversationManageCellGroupStyles'
import CwLoading from '../CwLoading/CwLoading'
import CwGrid from '../CwGrid/CwGrid'
import CwSearchBar from '../CwSearchBar/CwSearchBar'
import { CwCell, CwCellGroup } from '../CwCell'
import CwSwitch from '../CwSwitch/CwSwitch'
import CwTooltip from '../CwTooltip/CwTooltip'
import CwIcon from '../CwIcon/CwIcon'
import CwMemberGridCell from '../CwMemberGridCell/CwMemberGridCell'
import { useChatImText as useCwText } from '../../i18n/domains/chatIm'
import type { BsConversationManageSettingsBodyProps } from './types'

const cellValueClass =
  'max-w-[12rem] truncate [font-size:var(--font-size-body)] text-[var(--text-color-secondary)]'

/** 会话设置面板内容（成员网格 + 名称 / 项目 / 聊天记录 / 免打扰 / 背景 / 清空 / 投诉 / 退出删除） */
export default function BsConversationManageSettingsBody({
  loading,
  memberCount: _memberCount,
  showMemberSearch,
  memberSearchQuery,
  memberSearchActive,
  filteredMembers,
  showAddMemberInGrid,
  clearingMessages,
  pinned,
  muted,
  isAdmin,
  conversationDisplayName,
  myUserId,
  linkedProject,
  linkedCodeOwnerDisplay,
  linkedCodeLeadDisplay,
  canEditProjectLead,
  showLinkedProjectLocalPath,
  onMemberSearchQueryChange,
  onOpenInviteMember,
  onOpenMemberProfile,
  onOpenConversationNameEdit,
  onOpenConversationHistory,
  onOpenChatBackground,
  onComplain,
  onClearAllMessages,
  onLeaveConversation,
  onDeleteConversation,
  onPinnedSwitch,
  onMutedSwitch,
  onOpenProjectLeadPicker,
}: BsConversationManageSettingsBodyProps) {
  const t = useCwText()

  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--chat-message-area-bg)]">
      <div
        className={['min-h-0 flex-1 overflow-y-auto', APP_PAGE_SCROLL_SAFE_BOTTOM_CLASS]
          .filter(Boolean)
          .join(' ')}
      >
        {loading ? (
          <div className="flex flex-col items-center justify-center py-16">
            <CwLoading type="spinner" size="medium" />
          </div>
        ) : (
          <div className="flex flex-col pt-1">
            <section className={chatConversationManageMemberSectionClass}>
              {showMemberSearch ? (
                <div className="mb-2">
                  <CwSearchBar
                    value={memberSearchQuery}
                    placeholder={t('chatIm.conversation.searchMembers')}
                    showButton={false}
                    onChange={(value) => onMemberSearchQueryChange?.(value)}
                  />
                </div>
              ) : null}

              <p
                className="m-0 py-6 text-center text-xs text-[var(--text-color-placeholder)]"
                style={{
                  display:
                    memberSearchActive && filteredMembers.length === 0
                      ? undefined
                      : 'none',
                }}
              >
                {t('chatIm.conversation.noMatchingMembers')}
              </p>

              <CwGrid
                columns={5}
                gutter={12}
                rowGap={8}
                align="top"
                justify="start"
                flushStart
                flushEnd
                style={{
                  display:
                    !memberSearchActive || filteredMembers.length > 0
                      ? undefined
                      : 'none',
                }}
              >
                {filteredMembers.map((m) => (
                  <CwMemberGridCell
                    key={m.id}
                    density="compact"
                    label={m.name}
                    avatarUrl={m.avatar}
                    onClick={() => onOpenMemberProfile?.(m)}
                  />
                ))}
                {showAddMemberInGrid ? (
                  <CwMemberGridCell
                    key="__add_member__"
                    variant="add"
                    density="compact"
                    onClick={() => onOpenInviteMember?.()}
                  />
                ) : null}
              </CwGrid>
            </section>

            {isAdmin ? (
              <CwCellGroup appearance="inset-group">
                <CwCell
                  title={t('chatIm.conversation.conversationName')}
                  showArrow
                  clickable
                  showUnderline={false}
                  onClick={() => onOpenConversationNameEdit?.()}
                  rightSlot={
                    <span className="max-w-[12rem] truncate [font-size:var(--font-size-body)] text-[var(--text-color-secondary)]">
                      {conversationDisplayName}
                    </span>
                  }
                />
              </CwCellGroup>
            ) : null}

            {linkedProject ? (
              <CwCellGroup appearance="inset-group">
                <CwCell
                  title={t('chatIm.conversation.linkedProject')}
                  showArrow={false}
                  clickable={false}
                  rightSlot={
                    <span className={cellValueClass}>{linkedProject.name}</span>
                  }
                />
                <CwCell
                  title={t('chatIm.conversation.workingDirectory')}
                  showArrow={false}
                  clickable={false}
                  rightSlot={
                    showLinkedProjectLocalPath && linkedProject ? (
                      <CwTooltip
                        placement="left"
                        trigger="hover"
                        content={projectBindingsSummary(linkedProject)}
                        triggerSlot={
                          <button
                            type="button"
                            className="inline-flex shrink-0 items-center justify-center rounded-md p-1 text-[var(--brand-color-6)] transition-colors hover:bg-[var(--bg-color-component-hover)]"
                            aria-label={t('chatIm.conversation.viewWorkingDirectory')}
                          >
                            <CwIcon
                              name="common--action--link-line"
                              prefix="icon"
                              size={1.125}
                              className="inline-flex"
                            />
                          </button>
                        }
                      />
                    ) : myUserId && linkedProject.ownerId !== myUserId ? (
                      <span className="text-xs text-[var(--text-color-placeholder)]">
                        {t('chatIm.conversation.ownerOnly')}
                      </span>
                    ) : myUserId && linkedProject.ownerId === myUserId ? (
                      <span className="text-xs text-[var(--text-color-placeholder)]">
                        {t('chatIm.conversation.notSet')}
                      </span>
                    ) : undefined
                  }
                />
                <CwCell
                  title={t('chatIm.conversation.projectLead')}
                  showArrow={canEditProjectLead}
                  clickable={canEditProjectLead}
                  onClick={
                    canEditProjectLead
                      ? () => onOpenProjectLeadPicker?.()
                      : undefined
                  }
                  rightSlot={
                    <span
                      className={[
                        cellValueClass,
                        !linkedProject.leadUserId
                          ? 'text-[var(--text-color-placeholder)]'
                          : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                    >
                      {linkedCodeLeadDisplay}
                    </span>
                  }
                />
                <CwCell
                  title={t('chatIm.conversation.projectOwner')}
                  showArrow={false}
                  clickable={false}
                  showUnderline={false}
                  rightSlot={
                    <span className={cellValueClass}>{linkedCodeOwnerDisplay}</span>
                  }
                />
              </CwCellGroup>
            ) : null}

            <CwCellGroup appearance="inset-group">
              <CwCell
                title={t('chatIm.conversation.searchHistory')}
                showArrow
                clickable
                showUnderline={false}
                onClick={() => onOpenConversationHistory?.()}
              />
            </CwCellGroup>

            <CwCellGroup appearance="inset-group">
              <CwCell
                title={t('chatIm.conversation.muteNotifications')}
                clickable={false}
                showArrow={false}
                titleRightSlot={
                  <CwSwitch value={muted} onChange={(value) => onMutedSwitch?.(value)} />
                }
              />
              <CwCell
                title={t('chatIm.conversation.pinChat')}
                clickable={false}
                showArrow={false}
                showUnderline={false}
                titleRightSlot={
                  <CwSwitch value={pinned} onChange={(value) => onPinnedSwitch?.(value)} />
                }
              />
            </CwCellGroup>

            <CwCellGroup appearance="inset-group">
              <CwCell
                title={t('chatIm.conversation.setChatBackground')}
                showArrow
                clickable
                showUnderline={false}
                onClick={() => onOpenChatBackground?.()}
              />
            </CwCellGroup>

            {isAdmin ? (
              <CwCellGroup appearance="inset-group">
                <CwCell
                  title={t('chatIm.conversation.clearHistory')}
                  showArrow
                  clickable={!clearingMessages}
                  showUnderline={false}
                  onClick={() => onClearAllMessages?.()}
                  rightSlot={
                    clearingMessages ? (
                      <CwLoading type="spinner" size="small" />
                    ) : undefined
                  }
                />
              </CwCellGroup>
            ) : null}

            <CwCellGroup appearance="inset-group">
              <CwCell
                title={t('chatIm.conversation.complain')}
                showArrow
                clickable
                showUnderline={false}
                onClick={() => onComplain?.()}
              />
            </CwCellGroup>

            <CwCellGroup appearance="inset-group">
              <CwCell
                title={t('chatIm.conversation.leave')}
                clickable
                showArrow
                showUnderline={isAdmin}
                onClick={() => onLeaveConversation?.()}
              />
              {isAdmin ? (
                <CwCell
                  title={t('chatIm.conversation.delete')}
                  clickable
                  showArrow
                  showUnderline={false}
                  onClick={() => onDeleteConversation?.()}
                />
              ) : null}
            </CwCellGroup>
          </div>
        )}
      </div>
    </div>
  )
}