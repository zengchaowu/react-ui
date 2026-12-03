import { useEffect, useMemo, useState } from 'react'
import { showMessage } from '../../../utils/appMessage'
import type { ImConversationMemberProfile } from '@zengchaowu/shared/types/chat/imConversationMemberProfile'
import { openChatConversationHistoryDialog } from '../../../components/PageChatConversationHistoryView/openChatConversationHistoryDialog'
import { openImPeerProfileDialog } from '../../lib/openImPeerProfileDialog'
import type { ChatConversationHistoryContext } from '../../../components/PageChatConversationHistoryView/types'
import {
  chatOverlayFlowDialogLeadingNav,
  type ChatOverlayFlowLayoutHost,
} from '@zengchaowu/shared/constants/chatOverlayFlowLeadingNav'
import { getAuthSub } from '@zengchaowu/shared/functions/auth/jwtSub'
import type { ConversationManageSheetInstance } from './useConversationManageSheet'
import { useChatImText } from '../../../i18n/domains/chatIm'
import { useCommonText } from '../../../i18n/domains/common'

export type ConversationManagePane =
  | 'main'
  | 'nameEdit'
  | 'history'
  | 'background'
  | 'inviteMembers'
  | 'projectLeadPicker'

/** `BsConversationManageSheet` 的 props 定义（与 Vue `ConversationManageSheetPanesProps` 对齐） */
export interface ConversationManageSheetPanesProps {
  conversationId: string
  title: string
  myUserId: string | null
  /** 窄屏全页：消息列栈内 push，自带 ChatMobileSubPage 顶栏 */
  mobilePageNav?: boolean
  /** 宽屏 Dialog：list 内顶栏；宽屏 Sheet：顶栏在 Stack 外，push 子页时隐藏 */
  layoutHost?: ChatOverlayFlowLayoutHost
  /** 移动端 push「查找聊天记录」；桌面端用独立 Dialog */
  historyContext?: ChatConversationHistoryContext
}

export interface ConversationManageSheetPanesCallbacks {
  onClose: () => void
  onBack: () => void
  onUpdated: () => void
  onPrefsChanged: () => void
  onOpenConversationHistory: () => void
  /**
   * 打开成员资料（对应 Vue `openImPeerProfileDialog`）。
   * 未注入时走内置 `openImPeerProfileDialog`（含管理员移除成员）。
   */
  onOpenMemberProfile?: (member: ImConversationMemberProfile) => void
}

export interface UseConversationManageSheetPanesOptions {
  props: ConversationManageSheetPanesProps
  sheet: ConversationManageSheetInstance
  callbacks: ConversationManageSheetPanesCallbacks
}

/** 会话管理 Sheet 的子页导航、成员搜索与各子页回调（对应 Vue `useConversationManageSheetPanes`） */
export function useConversationManageSheetPanes(
  options: UseConversationManageSheetPanesOptions,
) {
  const { props, sheet, callbacks } = options
  const t = useChatImText()
  const tCommon = useCommonText()
  const {
    conversation,
    members,
    nameEdit,
    setNameEdit,
    linkedProject,
    linkedCodeOwnerDisplay,
    linkedCodeLeadDisplay,
    canEditProjectLead,
    setProjectLead,
    showLinkedProjectLocalPath,
    pinned,
    muted,
    setConversationPinned,
    setConversationMuted,
    canEditConversationName,
    memberCount,
    chatBackground,
    setChatBackground,
    setConversation,
    isAdmin,
    loading,
    clearingMessages,
    onAddMembers,
    onRemoveMember,
  } = sheet

  const [managePane, setManagePane] = useState<ConversationManagePane>('main')
  /** 当前用户 id（成员移除判定） */
  const currentUserId = useMemo(() => getAuthSub(), [])

  const manageInnerStack: 'list' | 'detail' =
    managePane === 'main' ? 'list' : 'detail'

  const useOverlayStack =
    !!props.mobilePageNav ||
    props.layoutHost === 'dialog' ||
    props.layoutHost === 'sheet'

  const manageListLeadingNav = chatOverlayFlowDialogLeadingNav(
    props.layoutHost ?? 'page',
    'list',
  )

  function onOverlayClose() {
    callbacks.onClose()
  }

  // 对应 Vue `onDeactivated`：离开会话 / 切换会话时回到列表层
  useEffect(() => {
    setManagePane('main')
  }, [props.conversationId])

  const conversationDisplayName = nameEdit.trim() || t('chatIm.conversation.notSet')

  const conversationAvatarSrc = conversation?.avatar?.trim() || undefined

  const conversationAvatarText = nameEdit.trim() || undefined

  const [inviteMembersSubmitting, setInviteMembersSubmitting] = useState(false)
  const [projectLeadSubmitting, setProjectLeadSubmitting] = useState(false)

  function openProjectLeadPicker() {
    if (!canEditProjectLead || !linkedProject) return
    // Vue 桌面端走 BsProjectLeadAgentPickerDialogContent 弹层；React 侧无该弹层，统一 push 子页
    setManagePane('projectLeadPicker')
  }

  const existingMemberUserIds = useMemo(
    () => members.map((m) => m.id).filter(Boolean),
    [members],
  )

  function openInviteMembersPage() {
    setManagePane('inviteMembers')
  }

  function backFromInviteMembers() {
    setManagePane('main')
  }

  function backFromProjectLeadPicker() {
    setManagePane('main')
  }

  async function onProjectLeadPicked(userId: string) {
    if (projectLeadSubmitting) return
    setProjectLeadSubmitting(true)
    try {
      const ok = await setProjectLead(userId)
      if (ok) backFromProjectLeadPicker()
    } finally {
      setProjectLeadSubmitting(false)
    }
  }

  async function onProjectLeadCleared() {
    if (projectLeadSubmitting) return
    setProjectLeadSubmitting(true)
    try {
      const ok = await setProjectLead(null)
      if (ok) backFromProjectLeadPicker()
    } finally {
      setProjectLeadSubmitting(false)
    }
  }

  async function onInviteMembersConfirm(userIds: string[]) {
    if (inviteMembersSubmitting) return
    setInviteMembersSubmitting(true)
    try {
      const ok = await onAddMembers(userIds)
      if (ok) backFromInviteMembers()
    } finally {
      setInviteMembersSubmitting(false)
    }
  }

  const [memberSearchQuery, setMemberSearchQuery] = useState('')

  const memberSearchActive = memberSearchQuery.trim().length > 0

  const filteredMembers = useMemo(() => {
    const q = memberSearchQuery.trim().toLowerCase()
    if (!q) return members
    return members.filter((m) => {
      const name = (m.name ?? '').trim().toLowerCase()
      return name.length > 0 && name.includes(q)
    })
  }, [memberSearchQuery, members])

  const showMemberSearch = members.length > 6

  const showAddMemberInGrid = isAdmin && !memberSearchActive

  function openMemberProfile(member: ImConversationMemberProfile) {
    if (callbacks.onOpenMemberProfile) {
      callbacks.onOpenMemberProfile(member)
      return
    }
    const myUserId = props.myUserId ?? currentUserId
    const canRemove = isAdmin && !!myUserId && member.id !== myUserId
    openImPeerProfileDialog({
      peerUserId: member.id,
      seedName: member.name,
      seedAvatar: member.avatar,
      peerAccountKind: member.accountKind,
      showRemoveMember: canRemove,
      onRemoveMember: canRemove
        ? () => {
            void onRemoveMember(member)
          }
        : undefined,
    })
  }

  function onPinnedSwitch(value: boolean) {
    void setConversationPinned(value)
  }

  function onMutedSwitch(value: boolean) {
    void setConversationMuted(value)
  }

  function onOpenConversationHistory() {
    if (props.mobilePageNav && props.historyContext) {
      if (!props.historyContext.messages.length) {
        showMessage(tCommon('common.conversationHistory.noMessages'), 'info')
        return
      }
      setManagePane('history')
      return
    }
    if (props.historyContext) {
      openChatConversationHistoryDialog(props.historyContext)
      return
    }
    callbacks.onOpenConversationHistory()
  }

  function backFromConversationHistory() {
    setManagePane('main')
  }

  function onOpenChatBackground() {
    setManagePane('background')
  }

  function backFromConversationBackground() {
    setManagePane('main')
  }

  function onConversationBackgroundSaved(backgroundId: string) {
    setChatBackground(backgroundId)
    callbacks.onPrefsChanged()
  }

  function onComplain() {
    showMessage(t('chatIm.conversationManage.complainNotReady'), 'info')
  }

  function openConversationNameEdit() {
    setManagePane('nameEdit')
  }

  function backFromConversationNameEdit() {
    setManagePane('main')
  }

  function onConversationNameSaved(name: string) {
    setNameEdit(name)
    if (conversation) {
      setConversation({ ...conversation, name })
    }
    callbacks.onUpdated()
  }

  function onMobilePageBack() {
    callbacks.onBack()
  }

  const settingsBodyProps = useMemo(
    () => ({
      loading,
      memberCount,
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
      myUserId: props.myUserId,
      linkedProject,
      linkedCodeOwnerDisplay,
      linkedCodeLeadDisplay,
      canEditProjectLead,
      showLinkedProjectLocalPath,
    }),
    [
      loading,
      memberCount,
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
      props.myUserId,
      linkedProject,
      linkedCodeOwnerDisplay,
      linkedCodeLeadDisplay,
      canEditProjectLead,
      showLinkedProjectLocalPath,
    ],
  )

  return {
    managePane,
    setManagePane,
    currentUserId,
    manageInnerStack,
    useOverlayStack,
    manageListLeadingNav,
    onOverlayClose,
    conversationDisplayName,
    conversationAvatarSrc,
    conversationAvatarText,
    inviteMembersSubmitting,
    projectLeadSubmitting,
    openProjectLeadPicker,
    existingMemberUserIds,
    openInviteMembersPage,
    backFromInviteMembers,
    backFromProjectLeadPicker,
    onProjectLeadPicked,
    onProjectLeadCleared,
    onInviteMembersConfirm,
    memberSearchQuery,
    setMemberSearchQuery,
    memberSearchActive,
    filteredMembers,
    showMemberSearch,
    showAddMemberInGrid,
    openMemberProfile,
    onPinnedSwitch,
    onMutedSwitch,
    onOpenConversationHistory,
    backFromConversationHistory,
    onOpenChatBackground,
    backFromConversationBackground,
    onConversationBackgroundSaved,
    onComplain,
    openConversationNameEdit,
    backFromConversationNameEdit,
    onConversationNameSaved,
    onMobilePageBack,
    settingsBodyProps,
    /** 供组件层读取，避免重复解构 */
    sheet,
  }
}

export type ConversationManageSheetPanesInstance = ReturnType<
  typeof useConversationManageSheetPanes
>