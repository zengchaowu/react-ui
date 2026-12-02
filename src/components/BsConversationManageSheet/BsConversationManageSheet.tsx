import { chatConversationManagePageClass } from '@zengchaowu/shared/constants/chat/chatConversationManageCellGroupStyles'
import {
  useConversationManageSheet,
  type ConversationManageSheetCallbacks,
} from '../../chatKit/hooks/conversation/useConversationManageSheet'
import { createConversationManageSheetDeps } from '../../chatKit/lib/conversationManageSheetDeps'
import BsConversationManageSettingsBody from '../BsConversationManageSettingsBody/BsConversationManageSettingsBody'
import CwChatOverlayStackShell from '../CwChatOverlayStackShell/CwChatOverlayStackShell'
import CwChatOverlayFlowListHeader from '../CwChatOverlayFlowListHeader/CwChatOverlayFlowListHeader'
import CwChatMobileNavBar from '../CwChatMobileNavBar/CwChatMobileNavBar'
import CwChatMobileSubPage from '../CwChatMobileSubPage/CwChatMobileSubPage'
import PageChatConversationNameEditView from '../PageChatConversationNameEditView/PageChatConversationNameEditView'
import PageChatConversationBackgroundView from '../PageChatConversationBackgroundView/PageChatConversationBackgroundView'
import PageChatConversationHistoryView from '../PageChatConversationHistoryView/PageChatConversationHistoryView'
import PageChatConversationInviteMembersView from '../PageChatConversationInviteMembersView/PageChatConversationInviteMembersView'
import PageChatConversationProjectLeadPickerView from '../PageChatConversationProjectLeadPickerView/PageChatConversationProjectLeadPickerView'
import {
  clearCustomConversationBackground,
  loadInviteMembersPickerContacts,
  saveCustomConversationBackground,
  updateConversationName,
} from '@zengchaowu/shared/functions/chat/lib/chatConversationManageViewActions'
import {
  useConversationManageSheetPanes,
  type ConversationManageSheetPanesProps,
} from '../../chatKit/hooks/conversation/useConversationManageSheetPanes'
import { useChatImText as useCwText } from '../../i18n/domains/chatIm'
import type { BsConversationManageSheetProps } from './types'

const saveConversationBackground = saveCustomConversationBackground as unknown as (
  conversationId: string,
  file: File,
) => Promise<string>

/** 会话管理 Sheet：设置面板（list）+ 名称编辑 / 聊天记录 / 背景 / 邀成员 / 负责人（detail） */
export default function BsConversationManageSheet({
  conversationId,
  title,
  myUserId,
  mobilePageNav = false,
  layoutHost = 'page',
  historyContext,
  onUpdated,
  onMessagesCleared,
  onConversationGone,
  onPrefsChanged,
  onClose,
  onBack,
  onOpenConversationHistory,
  onOpenMemberProfile,
}: BsConversationManageSheetProps) {
  const t = useCwText()

  const panesProps: ConversationManageSheetPanesProps = {
    conversationId,
    title,
    myUserId,
    mobilePageNav,
    layoutHost,
    historyContext,
  }

  const sheetCallbacks: ConversationManageSheetCallbacks = {
    notifyUpdated: () => onUpdated?.(),
    notifyMessagesCleared: (id) => onMessagesCleared?.(id),
    notifyConversationGone: (id) => onConversationGone?.(id),
    notifyPrefsChanged: () => onPrefsChanged?.(),
    requestClose: () => onClose?.(),
  }

  const sheet = useConversationManageSheet(
    panesProps,
    sheetCallbacks,
    createConversationManageSheetDeps(),
  )

  const panes = useConversationManageSheetPanes({
    props: panesProps,
    sheet,
    callbacks: {
      onClose: () => onClose?.(),
      onBack: () => onBack?.(),
      onUpdated: () => onUpdated?.(),
      onPrefsChanged: () => onPrefsChanged?.(),
      onOpenConversationHistory: () => onOpenConversationHistory?.(),
      onOpenMemberProfile,
    },
  })

  if (!panes.useOverlayStack) return null

  const settingsBody = (
    <BsConversationManageSettingsBody
      {...panes.settingsBodyProps}
      onMemberSearchQueryChange={panes.setMemberSearchQuery}
      onOpenInviteMember={panes.openInviteMembersPage}
      onOpenMemberProfile={panes.openMemberProfile}
      onOpenConversationNameEdit={panes.openConversationNameEdit}
      onOpenConversationHistory={panes.onOpenConversationHistory}
      onOpenChatBackground={panes.onOpenChatBackground}
      onComplain={panes.onComplain}
      onClearAllMessages={sheet.onClearAllMessages}
      onLeaveConversation={sheet.onLeaveConversation}
      onDeleteConversation={sheet.onDeleteConversation}
      onPinnedSwitch={panes.onPinnedSwitch}
      onMutedSwitch={panes.onMutedSwitch}
      onOpenProjectLeadPicker={panes.openProjectLeadPicker}
    />
  )

  return (
    <div className="flex h-full min-h-0 w-full flex-col">
      <CwChatOverlayStackShell
        className="min-h-0 flex-1"
        stack={panes.manageInnerStack}
        pageClass={chatConversationManagePageClass}
        listSlot={
          mobilePageNav ? (
            <CwChatMobileSubPage
              title={t('chatIm.conversation.settingsTitle')}
              pageClass={chatConversationManagePageClass}
              onBack={panes.onMobilePageBack}
            >
              {settingsBody}
            </CwChatMobileSubPage>
          ) : layoutHost === 'dialog' ? (
            <div className="flex h-full min-h-0 w-full flex-col">
              <CwChatMobileNavBar
                title={t('chatIm.conversation.settingsTitle')}
                leadingNav={panes.manageListLeadingNav}
                onBack={panes.onOverlayClose}
              />
              <div className="min-h-0 flex-1 overflow-y-auto">{settingsBody}</div>
            </div>
          ) : layoutHost === 'sheet' ? (
            <div className="flex h-full min-h-0 w-full flex-col">
              <CwChatOverlayFlowListHeader
                title={t('chatIm.conversation.settingsTitle')}
                onClose={panes.onOverlayClose}
              />
              <div className="min-h-0 flex-1 overflow-y-auto">{settingsBody}</div>
            </div>
          ) : null
        }
        detailSlot={
          <>
            {panes.managePane === 'nameEdit' ? (
              <PageChatConversationNameEditView
                conversationId={conversationId}
                initialName={sheet.nameEdit}
                avatarSrc={panes.conversationAvatarSrc}
                avatarText={panes.conversationAvatarText}
                readonly={!sheet.canEditConversationName}
                updateConversationName={updateConversationName}
                onBack={panes.backFromConversationNameEdit}
                onSaved={panes.onConversationNameSaved}
              />
            ) : null}
            {panes.managePane === 'history' && mobilePageNav && historyContext ? (
              <PageChatConversationHistoryView
                {...historyContext}
                onBack={panes.backFromConversationHistory}
              />
            ) : null}
            {panes.managePane === 'background' ? (
              <PageChatConversationBackgroundView
                conversationId={conversationId}
                initialBackgroundId={sheet.chatBackground}
                clearCustomConversationBackground={clearCustomConversationBackground}
                saveCustomConversationBackground={saveConversationBackground}
                onBack={panes.backFromConversationBackground}
                onSaved={panes.onConversationBackgroundSaved}
              />
            ) : null}
            {panes.managePane === 'inviteMembers' ? (
              <PageChatConversationInviteMembersView
                excludeUserIds={panes.existingMemberUserIds}
                submitting={panes.inviteMembersSubmitting}
                currentUserId={panes.currentUserId}
                loadContacts={loadInviteMembersPickerContacts}
                onBack={panes.backFromInviteMembers}
                onConfirm={panes.onInviteMembersConfirm}
              />
            ) : null}
            {panes.managePane === 'projectLeadPicker' && sheet.linkedProject ? (
              <PageChatConversationProjectLeadPickerView
                members={sheet.members}
                currentLeadUserId={sheet.linkedProject.leadUserId ?? null}
                submitting={panes.projectLeadSubmitting}
                canClear={!!sheet.linkedProject.leadUserId?.trim()}
                onBack={panes.backFromProjectLeadPicker}
                onPick={panes.onProjectLeadPicked}
                onClear={panes.onProjectLeadCleared}
              />
            ) : null}
          </>
        }
      />
    </div>
  )
}