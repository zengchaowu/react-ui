import type { ReactNode, RefObject } from 'react'
import type { CwChatMessageListProps } from '../CwChatMessageList/types'
import type { CwChatMessageListHandle } from '../CwChatMessageList/CwChatMessageList'

export type { CwChatMessageListEmits } from '../CwChatMessageList/types'

export type ChatViewMobileMessagesShellProps = Omit<
  CwChatMessageListProps,
  'downloadByUrl' | 'fileDownloadProgressResolver' | 'revealLocalFile'
> & {
  shellRootClass?: string
  shellStyles?: Partial<{ root: string }>
  messagesBackgroundLayerStyle?: Record<string, string> | null
}

export interface CwChatViewMobileMessagesShellProps
  extends ChatViewMobileMessagesShellProps {
  /** 等价 Vue 具名插槽 `header` */
  headerSlot?: ReactNode
  /** 等价 Vue 具名插槽 `footer` */
  footerSlot?: ReactNode
}

/** 等价 Vue `defineExpose` 暴露的实例 API */
export interface CwChatViewMobileMessagesShellHandle {
  /** 内部 `CwChatMessageList` 实例（用于自动滚动 / 视口读取） */
  readonly messageListRef: RefObject<CwChatMessageListHandle | null>
  getViewport: () => HTMLElement | null
}