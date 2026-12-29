import type { WorkCodeRepo } from '@zengchaowu/shared/types/work-code-repo'
import type { ImConversationMemberProfile } from '@zengchaowu/shared/types/chat/imConversationMemberProfile'

/** 会话设置面板 props（与 Vue `BsConversationManageSettingsBody` 的 props + emits 对齐） */
export interface BsConversationManageSettingsBodyProps {
  loading: boolean
  memberCount: number
  showMemberSearch: boolean
  memberSearchQuery: string
  memberSearchActive: boolean
  filteredMembers: ImConversationMemberProfile[]
  showAddMemberInGrid: boolean
  clearingMessages: boolean
  pinned: boolean
  muted: boolean
  isAdmin: boolean
  conversationDisplayName: string
  myUserId: string | null
  linkedProject: WorkCodeRepo | null
  linkedCodeOwnerDisplay: string
  linkedCodeLeadDisplay: string
  canEditProjectLead: boolean
  showLinkedProjectLocalPath: boolean
  /** 对应 Vue `update:memberSearchQuery` */
  onMemberSearchQueryChange?: (value: string) => void
  /** 对应 Vue `open-invite-member` */
  onOpenInviteMember?: () => void
  /** 对应 Vue `open-member-profile` */
  onOpenMemberProfile?: (member: ImConversationMemberProfile) => void
  /** 对应 Vue `open-conversation-name-edit` */
  onOpenConversationNameEdit?: () => void
  /** 对应 Vue `open-conversation-history` */
  onOpenConversationHistory?: () => void
  /** 对应 Vue `open-chat-background` */
  onOpenChatBackground?: () => void
  /** 对应 Vue `complain` */
  onComplain?: () => void
  /** 对应 Vue `clear-all-messages` */
  onClearAllMessages?: () => void
  /** 对应 Vue `leave-conversation` */
  onLeaveConversation?: () => void
  /** 对应 Vue `delete-conversation` */
  onDeleteConversation?: () => void
  /** 对应 Vue `pinned-switch` */
  onPinnedSwitch?: (value: boolean) => void
  /** 对应 Vue `muted-switch` */
  onMutedSwitch?: (value: boolean) => void
  /** 对应 Vue `open-project-lead-picker` */
  onOpenProjectLeadPicker?: () => void
}