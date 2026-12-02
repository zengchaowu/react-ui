import type { ChatConversation, ChatMessage } from '@zengchaowu/shared/types/im-chat'
import type { ImConversation } from '@zengchaowu/shared/functions/chat/api/im'
import { getAuthSub } from '@zengchaowu/shared/functions/auth/jwtSub'
import {
  getAdminImDb,
  imDbClearConversationDismiss,
  imDbUpsertConversations,
} from '@zengchaowu/shared/functions/im/adminImDexie/facade'
import { normalizeImConversationId } from '@zengchaowu/shared/functions/im/imConversationId'
import { takePendingChatConversation } from '@zengchaowu/shared/functions/im/imPendingOpenConversation'
import { buildSelectConversationUiState } from '@zengchaowu/shared/functions/im/buildSelectConversationUiState'

/**
 * 选中会话所需的宿主状态写回（对应 Vue 侧同名 composable 的 Refs）。
 * Vue 直接写 `ref.value`，React 侧通过 setter 写回。
 */
export interface SelectConversationAfterImCreateDeps {
  setActiveId: (conversationId: string | null) => void
  setMessages: (messages: ChatMessage[]) => void
  isBelowMd: boolean
  setMobileChatStack: (stack: 'list' | 'detail') => void
  refreshConversationsFromDexie: () => Promise<void>
  loadMessages: (conversationId: string) => Promise<void>
  syncMobileConversationInRoute?: (
    conversationId: string,
    wasList: boolean,
    forcePush: boolean,
  ) => void
  requestComposerFocus?: () => void
}

/** 等价 Vue `nextTick`：等一帧，确保列表 / 消息已提交后聚焦输入框 */
function afterCommit(): Promise<void> {
  return new Promise<void>((resolve) => {
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => resolve())
      return
    }
    setTimeout(resolve, 0)
  })
}

async function applySelectConversation(
  conversationId: string,
  deps: SelectConversationAfterImCreateDeps,
): Promise<void> {
  const newCid = normalizeImConversationId(conversationId)
  if (!newCid) return
  const ui = buildSelectConversationUiState({
    conversationId: newCid,
    isBelowMd: deps.isBelowMd,
    normalizeConversationId: normalizeImConversationId,
  })
  if (!ui) return
  void takePendingChatConversation()
  deps.setMessages([])
  deps.setActiveId(ui.activeId)
  if (ui.mobileStack === 'detail') deps.setMobileChatStack('detail')
  deps.syncMobileConversationInRoute?.(newCid, false, true)
  await deps.refreshConversationsFromDexie()
  await deps.loadMessages(newCid)
  await afterCommit()
  deps.requestComposerFocus?.()
}

/** 与「发起会话 / 输入账号」一致：写入本地、刷新列表、选中并拉消息（对应 Vue `selectConversationAfterImCreate`） */
export async function selectConversationAfterImCreate(
  conv: ImConversation,
  deps: SelectConversationAfterImCreateDeps,
): Promise<void> {
  const uid = getAuthSub()
  if (uid) {
    const db = await getAdminImDb(uid)
    if (db) {
      try {
        await imDbClearConversationDismiss(db, conv.id)
        await imDbUpsertConversations(db, [conv])
      } catch (e) {
        console.warn('[ChatView] Dexie upsert after create conversation', e)
      }
    }
  }
  await applySelectConversation(conv.id, deps)
}

/** 已有会话 id 时选中（如仅 navigateToChatConversation 传入 id），对应 Vue `selectConversationById` */
export async function selectConversationById(
  conversationId: string,
  deps: SelectConversationAfterImCreateDeps,
): Promise<void> {
  const newCid = normalizeImConversationId(conversationId)
  if (!newCid) return
  const uid = getAuthSub()
  if (uid) {
    const db = await getAdminImDb(uid)
    if (db) {
      try {
        await imDbClearConversationDismiss(db, newCid)
      } catch (e) {
        console.warn('[ChatView] imDbClearConversationDismiss', e)
      }
    }
  }
  await applySelectConversation(newCid, deps)
}