import type { ChatConversation } from '@zengchaowu/shared/types/im-chat'
import { getAuthSub } from '@zengchaowu/shared/functions/auth/jwtSub'
import type { useMobileStackRouter } from '../useMobileStackRouter'

type MobileStackRouter = ReturnType<typeof useMobileStackRouter>

/** 会话设置浮层入参的最小结构，具体类型由站点实现收窄 */
export interface ChatConversationManageSheetOpenShape {
  conversationId: string
  title?: string
  myUserId: string | null
  historyContext?: unknown
  onUpdated?: () => void
  onMessagesCleared?: (conversationId: string) => void
  onConversationGone?: (conversationId: string) => void
  onPrefsChanged?: () => void
}

export interface UseChatViewConversationManageOptions<THistoryContext> {
  currentConversation: ChatConversation | null
  isBelowMd: boolean
  /** 当前路由 query（对应 Vue `route.query`） */
  getRouteQuery: () => Record<string, unknown>
  mobileManageRouter: MobileStackRouter
  setMobileMessagePane: (pane: 'messages' | 'manage') => void
  historyContext: () => THistoryContext
  syncConversationsFromServer: () => Promise<void>
  loadConversationLocalPrefs: () => Promise<void> | void
  applyConversationMessagesCleared: (conversationId: string) => Promise<void> | void
  applyConversationGone: (conversationId: string) => Promise<void> | void
}

/** 站点注入：打开会话设置浮层（宽屏路径） */
export interface CreateUseChatViewConversationManageDeps<
  TSheetOptions extends ChatConversationManageSheetOpenShape,
> {
  openConversationManageSheet: (options: TSheetOptions) => void
}

/**
 * 会话设置入口：窄屏走 conv_manage 子栈，宽屏打开管理浮层。
 * 对应 Vue `createUseChatViewConversationManage`（工厂 + 依赖注入）。
 */
export function createUseChatViewConversationManage<
  TSheetOptions extends ChatConversationManageSheetOpenShape,
>(deps: CreateUseChatViewConversationManageDeps<TSheetOptions>) {
  return function useChatViewConversationManage(
    opts: UseChatViewConversationManageOptions<TSheetOptions['historyContext']>,
  ) {
    async function onConversationManageUpdated() {
      await opts.syncConversationsFromServer()
    }

    function onConversationManagePrefsChanged() {
      void opts.loadConversationLocalPrefs()
    }

    function onConversationMessagesCleared(conversationId: string) {
      void opts.applyConversationMessagesCleared(conversationId)
    }

    function onConversationGone(conversationId: string) {
      void opts.applyConversationGone(conversationId)
    }

    function handleOpenConversationManage() {
      const conversation = opts.currentConversation
      if (!conversation) return
      if (opts.isBelowMd) {
        const query = opts.getRouteQuery()
        const patch: Record<string, string> = { conv_manage: '1' }
        if (!query.c) {
          patch.c = conversation.id
        }
        opts.mobileManageRouter.pushQuery(patch)
        opts.setMobileMessagePane('manage')
        return
      }
      deps.openConversationManageSheet({
        conversationId: conversation.id,
        title: conversation.name,
        myUserId: getAuthSub(),
        historyContext: opts.historyContext(),
        onUpdated: onConversationManageUpdated,
        onMessagesCleared: onConversationMessagesCleared,
        onConversationGone,
        onPrefsChanged: () => {
          void opts.loadConversationLocalPrefs()
        },
      } as unknown as TSheetOptions)
    }

    return {
      onConversationManageUpdated,
      onConversationManagePrefsChanged,
      onConversationMessagesCleared,
      onConversationGone,
      handleOpenConversationManage,
    }
  }
}