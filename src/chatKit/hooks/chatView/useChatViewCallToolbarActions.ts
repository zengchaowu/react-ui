import { useRef } from 'react'
import type { CwChatToolbarActionPayload } from '@zengchaowu/ui-shared/components/CwChatToolbar/types'
import { showMessage } from '../../../utils/appMessage'
import { readImCallText } from '../imCall/imCallRuntimeConfig'
import { startVideoCall, startVoiceCall } from '../imCall/useImCallSession'
import {
  fetchAssistPeerMachines,
  startRemoteAssist,
} from '../imCall/useImRemoteAssistSession'
import { openRemoteAssistTypeSheet } from '../imCall/openRemoteAssistTypeSheet'
import { openRemoteAssistTargetMachineSheet } from '../imCall/openRemoteAssistTargetMachineSheet'

/**
 * 输入框工具栏里的通话 / 远程协助按钮。
 * 对应 vue-ui `composables/chatKit/imCall/useChatViewCallToolbarActions.ts`。
 *
 * React 差异：Vue 侧 `currentConversation` 是 `Ref`，这里改为 getter（`getCurrentConversation`），
 * 避免 hook 内部闭包读到过期的会话；其余流程与 Vue 一致。
 */

export interface ChatViewCallConversation {
  id: string
  name: string
}

export interface UseChatViewCallToolbarActionsOptions {
  getCurrentConversation: () => ChatViewCallConversation | null
  /** 非通话类 toolbar 动作交回页面处理 */
  handleMessageInputToolbarAction: (payload: CwChatToolbarActionPayload) => void
}

export function useChatViewCallToolbarActions(
  options: UseChatViewCallToolbarActionsOptions,
) {
  const optionsRef = useRef(options)
  optionsRef.current = options

  function handleVoiceCall(): void {
    const conv = optionsRef.current.getCurrentConversation()
    if (!conv) return
    startVoiceCall({ conversationId: conv.id, peerLabel: conv.name })
  }

  function handleVideoCall(): void {
    const conv = optionsRef.current.getCurrentConversation()
    if (!conv) return
    startVideoCall({ conversationId: conv.id, peerLabel: conv.name })
  }

  async function handleRemoteAssist(): Promise<void> {
    const conv = optionsRef.current.getCurrentConversation()
    if (!conv) return
    const choice = await openRemoteAssistTypeSheet()
    if (choice === 'cancel') return

    if (choice === 'peer') {
      const peerMachines = await fetchAssistPeerMachines(conv.id)
      if (!peerMachines) return
      if (peerMachines.machines.length === 0) {
        const text = readImCallText('chatIm.remoteAssist.toast.noOnlineDesktop')
        if (text) showMessage(text, 'warning')
        return
      }
      let targetMachineId = peerMachines.machines[0]!.machineId
      if (peerMachines.machines.length > 1) {
        const picked = await openRemoteAssistTargetMachineSheet(peerMachines.machines)
        if (picked.kind === 'cancel') return
        targetMachineId = picked.machineId
      }
      startRemoteAssist({
        conversationId: conv.id,
        peerLabel: conv.name,
        hostRole: choice,
        targetMachineId,
      })
      return
    }

    startRemoteAssist({
      conversationId: conv.id,
      peerLabel: conv.name,
      hostRole: choice,
    })
  }

  function onComposerToolbarTap(payload: CwChatToolbarActionPayload): void {
    if (payload.key === 'voice_call') {
      handleVoiceCall()
      return
    }
    if (payload.key === 'video_call') {
      handleVideoCall()
      return
    }
    if (payload.key === 'remote_assist') {
      void handleRemoteAssist()
      return
    }
    optionsRef.current.handleMessageInputToolbarAction(payload)
  }

  return {
    handleVoiceCall,
    handleVideoCall,
    handleRemoteAssist,
    onComposerToolbarTap,
  }
}