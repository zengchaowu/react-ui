import type { CwSelectOption } from '../CwSelect/types'

export interface CwChatConversationHistoryFilterFieldsProps {
  senderSelectOptions: CwSelectOption[]
  mentionSelectOptions: CwSelectOption[]
  /** 等价 Vue `v-model:senderIds` */
  senderIds: string[]
  /** 等价 Vue `v-model:mentionUserIds` */
  mentionUserIds: string[]
  /** 等价 Vue `v-model:timeStartMs` */
  timeStartMs: number | null
  /** 等价 Vue `v-model:timeEndMs` */
  timeEndMs: number | null
  onSenderIdsChange?: (ids: string[]) => void
  onMentionUserIdsChange?: (ids: string[]) => void
  onTimeStartMsChange?: (value: number | null) => void
  onTimeEndMsChange?: (value: number | null) => void
  /** 等价 Vue `@reset` */
  onReset?: () => void
}