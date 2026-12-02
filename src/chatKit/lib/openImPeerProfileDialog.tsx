import { createElement } from 'react'
import { useImApi } from '@zengchaowu/shared/functions/chat/api/im'
import { getAuthSub } from '@zengchaowu/shared/functions/auth/jwtSub'
import { isImAiAgentAccount } from '@zengchaowu/shared/functions/im/imAccountKind'
import { imProfileDynamicDialogConfig } from '@zengchaowu/ui-shared/constants/chat/chatViewImLayoutClassnames'
import type { ImAccountKind } from '@zengchaowu/shared/types/im-account-kind'
import BsImPeerProfileDialog from '../../components/BsImPeerProfileDialog/BsImPeerProfileDialog'
import { showDynamicDialog } from '../../components/CwDynamicDialog/showDynamicDialog'
import { openChatConversationWithPeer } from './openChatConversationWithPeer'

export type OpenImPeerProfileDialogOptions = {
  peerUserId: string
  seedName?: string
  seedAvatar?: string
  peerAccountKind?: ImAccountKind | null
  /** 会话设置等场景：展示「移除成员」并回调（确认逻辑由调用方处理） */
  showRemoveMember?: boolean
  onRemoveMember?: () => void
  /** 默认：按是否智能体决定 reuse 后跳转消息页 */
  onStartChat?: (peerUserId: string) => void | Promise<void>
}

/** 打开 IM 用户资料卡（等价 Vue `openImPeerProfileDialog`，命令式 DynamicDialog） */
export function openImPeerProfileDialog(options: OpenImPeerProfileDialogOptions) {
  const imApi = useImApi()
  let closeDialog: () => void = () => {}
  const onStartChat =
    options.onStartChat ??
    (async (peerUserId: string) => {
      const uid = getAuthSub()
      if (!uid) return
      await openChatConversationWithPeer(peerUserId, (peer) =>
        imApi.createConversation({
          creatorId: uid,
          name: '',
          memberIds: [peer],
          reuse: !isImAiAgentAccount(options.peerAccountKind),
        }),
      )
      closeDialog()
    })
  const dialog = showDynamicDialog({
    component: createElement(BsImPeerProfileDialog, {
      peerUserId: options.peerUserId,
      seedName: options.seedName,
      seedAvatar: options.seedAvatar,
      showRemoveMember: options.showRemoveMember,
      onRemoveMember: options.onRemoveMember,
      onStartChat: () => onStartChat(options.peerUserId.trim()),
      close: () => {
        closeDialog()
      },
    }),
    config: { ...imProfileDynamicDialogConfig },
  })
  closeDialog = () => dialog.close()
  return { close: closeDialog }
}