import { createElement, useRef, useState } from 'react'
import type { ImAiAgentCatalogRow, ImAiChatAgentOption } from '@zengchaowu/shared/types/im-ai-agent'
import type { ChatConversation, ChatMessage } from '@zengchaowu/shared/types/im-chat'
import type { ImContact } from '@zengchaowu/shared/types/im-contact'
import type { useImApi } from '@zengchaowu/shared/functions/chat/api/im'
import type { ImConversation } from '@zengchaowu/shared/functions/chat/api/im'
import { getAuthSub } from '@zengchaowu/shared/functions/auth/jwtSub'
import { mapImAiAgentDtosToChatOptions } from '@zengchaowu/shared/functions/im/mapImAiAgentDtosToChatOptions'
import { shouldReuseImConversationOnCreate } from '@zengchaowu/shared/functions/im/shouldReuseImConversationOnCreate'
import { enrichImContactsPeerProfiles } from '@zengchaowu/shared/functions/chat/lib/imContacts'
import {
  chatDialogFormWithFooterBodyClass,
  chatDialogMobileContentClass,
  chatDialogSectionTitleClass,
} from '@zengchaowu/ui-shared/constants/chat/chatViewImLayoutClassnames'
import { showDynamicDialog } from '../../../components/CwDynamicDialog/showDynamicDialog'
import ChatViewMemberPickerDialogContent from '../../../components/CwChatViewMemberPickerDialogContent/CwChatViewMemberPickerDialogContent'
import ChatViewAgentPickerDialogContent from '../../../components/CwChatViewAgentPickerDialogContent/CwChatViewAgentPickerDialogContent'
import ChatNewConversationDialog from '../../../components/CwChatNewConversationDialog/CwChatNewConversationDialog'
import { showApiError, showMessage } from '../../../utils/appMessage'
import { useCommonChatKitText } from '../../../i18n/domains/commonChatKit'
import { selectConversationAfterImCreate } from '../../lib/selectConversationAfterImCreate'
import { chatGlassMenuPopupPlugins } from './chatCwPopupPlugins'

export type ChatViewNewConversationFlowImApi = Pick<
  ReturnType<typeof useImApi>,
  'createConversation' | 'getContacts'
>

/** 会话列表面板只需暴露新建会话弹层引用 */
export interface ChatViewNewConversationFlowConversationListPanelLike {
  newConvPopupRef?: { hide?: () => void } | null
}

export interface UseChatViewNewConversationFlowOptions {
  imApi: ChatViewNewConversationFlowImApi
  /** 会话列表面板（对应 Vue `conversationListPanelRef`），用于关闭面板内联弹层 */
  getConversationListPanel?: () => ChatViewNewConversationFlowConversationListPanelLike | null
  getConversations: () => ChatConversation[]
  getActiveId: () => string | null
  getMessages: () => ChatMessage[]
  /** 选中新建的会话后写回 */
  setActiveId: (conversationId: string | null) => void
  setMessages: (messages: ChatMessage[]) => void
  isBelowMd: boolean
  getMobileChatStack: () => 'list' | 'detail'
  setMobileChatStack: (stack: 'list' | 'detail') => void
  refreshConversationsFromDexie: () => Promise<void>
  loadMessages: (conversationId: string) => Promise<void>
  /** 与聊天页中窄视口（isBelowMd）路由同步一致 */
  syncMobileConversationInRoute?: (
    conversationId: string,
    wasList: boolean,
    forcePush?: boolean,
  ) => void
  /** 新建会话打开后聚焦消息输入框 */
  requestComposerFocus?: () => void
}

export interface CreateUseChatViewNewConversationFlowDeps {
  fetchImAiAgents: () => Promise<ImAiAgentCatalogRow[]>
  /** 未登录时的站点登录引导（原 promptPhoneLogin） */
  promptPhoneLogin: () => unknown
  /** 创建中遮罩（对应 Vue `showHud`）；未注入时不展示 */
  showHud?: () => { close: () => void }
}

/** 等价 Vue `nextTick`：等一帧后再关闭弹窗，避免与内部收尾竞态 */
function afterCommit(callback: () => void) {
  setTimeout(callback, 0)
}

/**
 * 新建会话流程：AI Agent 选择、按用户 ID 发起、多人聊天发起。
 * 对应 Vue `createUseChatViewNewConversationFlow`；Vue 的 Ref 改为 state + getter/setter，
 * 弹窗组件由 React 侧直接引入（Vue 侧经 `deps` 传入组件是因为 `h()` 需要）。
 */
export function createUseChatViewNewConversationFlow(
  deps: CreateUseChatViewNewConversationFlowDeps,
) {
  return function useChatViewNewConversationFlow(
    options: UseChatViewNewConversationFlowOptions,
  ) {
    const t = useCommonChatKitText()
    const tRef = useRef(t)
    tRef.current = t
    const optionsRef = useRef(options)
    optionsRef.current = options
    const depsRef = useRef(deps)
    depsRef.current = deps

    const [newConvInlinePanel, setNewConvInlinePanel] = useState<null | 'by-peer-input'>(null)
    const [newPeerUserIdInput, setNewPeerUserIdInput] = useState('')
    const [memberPickerIdsRaw, setMemberPickerIdsRaw] = useState('')
    const [newConvSubmitting, setNewConvSubmittingState] = useState(false)
    const [aiChatAgentOptions, setAiChatAgentOptionsState] = useState<ImAiChatAgentOption[]>([])

    const newPeerUserIdInputRef = useRef('')
    const submittingRef = useRef(false)
    const aiChatAgentOptionsRef = useRef<ImAiChatAgentOption[]>([])

    function setSubmitting(value: boolean) {
      submittingRef.current = value
      setNewConvSubmittingState(value)
    }

    function setPeerUserIdInput(value: string) {
      newPeerUserIdInputRef.current = value
      setNewPeerUserIdInput(value)
    }

    function setAiChatAgentOptions(value: ImAiChatAgentOption[]) {
      aiChatAgentOptionsRef.current = value
      setAiChatAgentOptionsState(value)
    }

    function hideNewConvPopup() {
      optionsRef.current.getConversationListPanel?.()?.newConvPopupRef?.hide?.()
    }

    function resetNewConversationPopupState() {
      setPeerUserIdInput('')
      setMemberPickerIdsRaw('')
      setSubmitting(false)
    }

    async function loadAiChatAgentOptions() {
      try {
        const rows = await depsRef.current.fetchImAiAgents()
        setAiChatAgentOptions(mapImAiAgentDtosToChatOptions(rows))
      } catch {
        setAiChatAgentOptions([])
      }
    }

    function onNewConvPopupVisibleChange(v: boolean) {
      if (v) resetNewConversationPopupState()
    }

    function closeInlineNewConversationPanel() {
      setNewConvInlinePanel(null)
      resetNewConversationPopupState()
    }

    async function selectConversationAfterCreate(conv: ImConversation) {
      await selectConversationAfterImCreate(conv, {
        setActiveId: (conversationId) => optionsRef.current.setActiveId(conversationId),
        setMessages: (messages) => optionsRef.current.setMessages(messages),
        isBelowMd: optionsRef.current.isBelowMd,
        setMobileChatStack: (stack) => optionsRef.current.setMobileChatStack(stack),
        refreshConversationsFromDexie: () =>
          optionsRef.current.refreshConversationsFromDexie(),
        loadMessages: (conversationId) => optionsRef.current.loadMessages(conversationId),
        syncMobileConversationInRoute: (conversationId, wasList, forcePush) =>
          optionsRef.current.syncMobileConversationInRoute?.(conversationId, wasList, forcePush),
        requestComposerFocus: () => optionsRef.current.requestComposerFocus?.(),
      })
    }

    async function createAndOpenAiConversation(agentUserId: string) {
      if (submittingRef.current) return
      const peer = agentUserId.trim()
      if (!peer) {
        showMessage(tRef.current('commonChatKit.newConversation.selectAgentRequired'), 'warning')
        return
      }
      setSubmitting(true)
      const hud = depsRef.current.showHud?.()
      try {
        const uid = getAuthSub()
        if (!uid) {
          void depsRef.current.promptPhoneLogin()
          return
        }
        const conv = await optionsRef.current.imApi.createConversation({
          creatorId: uid,
          name: '',
          memberIds: [peer],
          reuse: false,
        })
        await selectConversationAfterCreate(conv)
        hideNewConvPopup()
        closeInlineNewConversationPanel()
      } catch (e) {
        showApiError(e)
      } finally {
        hud?.close()
        setSubmitting(false)
      }
    }

    async function createAndOpenConversationByPeerInput(): Promise<boolean> {
      const raw = newPeerUserIdInputRef.current.trim()
      if (!raw) {
        showMessage(tRef.current('commonChatKit.newConversation.peerInputRequired'), 'warning')
        return false
      }
      if (submittingRef.current) return false
      setSubmitting(true)
      const hud = depsRef.current.showHud?.()
      try {
        const uid = getAuthSub()
        if (!uid) {
          void depsRef.current.promptPhoneLogin()
          return false
        }
        const conv = await optionsRef.current.imApi.createConversation({
          creatorId: uid,
          name: '',
          memberIds: [raw],
          reuse: true,
        })
        await selectConversationAfterCreate(conv)
        hideNewConvPopup()
        closeInlineNewConversationPanel()
        return true
      } catch (e) {
        showApiError(e)
        return false
      } finally {
        hud?.close()
        setSubmitting(false)
      }
    }

    function openAgentSelectDialog() {
      if (submittingRef.current) return
      hideNewConvPopup()

      let closeDialog: () => void = () => undefined
      const dialog = showDynamicDialog({
        component: createElement(ChatViewAgentPickerDialogContent, {
          submitting: submittingRef.current,
          loadAgents: async () =>
            mapImAiAgentDtosToChatOptions(await depsRef.current.fetchImAiAgents()),
          onLoaded: (opts: ImAiChatAgentOption[]) => setAiChatAgentOptions(opts),
          onEmpty: () => {
            afterCommit(() => closeDialog())
          },
          onPick: (userId: string) => {
            closeDialog()
            void createAndOpenAiConversation(userId)
          },
        }),
        config: {
          content: { class: chatDialogMobileContentClass },
          header: createElement(
            'div',
            { className: chatDialogSectionTitleClass },
            tRef.current('commonChatKit.newConversation.selectAgentTitle'),
          ),
        },
      })
      closeDialog = () => dialog.close()
    }

    function openNewConversationByPeerInputDialog() {
      hideNewConvPopup()
      let closeDialog: () => void = () => undefined
      const dialog = showDynamicDialog({
        component: createElement(ChatNewConversationDialog, {
          onSubmit: async (input: string): Promise<boolean> => {
            setPeerUserIdInput(input)
            return await createAndOpenConversationByPeerInput()
          },
          close: () => closeDialog(),
        }),
        config: {
          body: { class: chatDialogFormWithFooterBodyClass },
          content: { class: 'w-full max-w-[27.5rem]' },
          header: createElement(
            'div',
            { className: chatDialogSectionTitleClass },
            tRef.current('commonChatKit.newConversation.startConversationTitle'),
          ),
        },
      })
      closeDialog = () => dialog.close()
    }

    function createAndOpenMemberPickerConversation() {
      if (submittingRef.current) return
      hideNewConvPopup()

      let closeDialog: () => void = () => undefined
      const dialog = showDynamicDialog({
        component: createElement(ChatViewMemberPickerDialogContent, {
          submitting: submittingRef.current,
          currentUserId: getAuthSub(),
          loadContacts: async () =>
            enrichImContactsPeerProfiles(
              (await optionsRef.current.imApi.getContacts({ limit: 200, offset: 0 })) ?? [],
            ),
          loadAgents: async () =>
            mapImAiAgentDtosToChatOptions(await depsRef.current.fetchImAiAgents()),
          onLoaded: (_contacts: ImContact[], agents: ImAiChatAgentOption[]) =>
            setAiChatAgentOptions(agents),
          onEmpty: () => {
            afterCommit(() => closeDialog())
          },
          close: () => closeDialog(),
          onSubmit: async (conversationName: string, memberIds: string[]): Promise<boolean> => {
            if (submittingRef.current) return false
            setSubmitting(true)
            const hud = depsRef.current.showHud?.()
            try {
              const uid = getAuthSub()
              if (!uid) {
                void depsRef.current.promptPhoneLogin()
                return false
              }
              const conv = await optionsRef.current.imApi.createConversation({
                creatorId: uid,
                name: conversationName,
                memberIds,
                reuse: shouldReuseImConversationOnCreate({
                  memberIds,
                  agentUserIds: aiChatAgentOptionsRef.current.map((a) => a.userId),
                }),
              })
              await selectConversationAfterCreate(conv)
              closeInlineNewConversationPanel()
              return true
            } catch (e) {
              showApiError(e)
              return false
            } finally {
              hud?.close()
              setSubmitting(false)
            }
          },
        }),
        config: {
          body: { class: chatDialogFormWithFooterBodyClass },
          content: { class: chatDialogMobileContentClass },
          header: createElement(
            'div',
            { className: chatDialogSectionTitleClass },
            tRef.current('commonChatKit.newConversation.startGroupTitle'),
          ),
        },
      })
      closeDialog = () => dialog.close()
    }

    return {
      newConvInlinePanel,
      setNewConvInlinePanel,
      newPeerUserIdInput,
      setNewPeerUserIdInput,
      memberPickerIdsRaw,
      setMemberPickerIdsRaw,
      newConvSubmitting,
      aiChatAgentOptions,
      newConvPopupPlugins: chatGlassMenuPopupPlugins,
      resetNewConversationPopupState,
      loadAiChatAgentOptions,
      onNewConvPopupVisibleChange,
      openAgentSelectDialog,
      openNewConversationByPeerInputDialog,
      closeInlineNewConversationPanel,
      createAndOpenAiConversation,
      createAndOpenConversationByPeerInput,
      createAndOpenMemberPickerConversation,
      hideNewConvPopup,
    }
  }
}