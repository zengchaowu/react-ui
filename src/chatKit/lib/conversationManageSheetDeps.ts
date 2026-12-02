import type { ConversationManageSheetDeps } from '../hooks/conversation/useConversationManageSheet'
import { useImApi } from '@zengchaowu/shared/functions/chat/api/im'
import { getAuthSub } from '@zengchaowu/shared/functions/auth/jwtSub'
import {
  getAdminImDb,
  imDbGetConversation,
  imDbGetConversationPref,
  imDbGetUserProfilesBulk,
  imDbUpsertConversationPref,
  imDbUpsertConversations,
  imDbUpsertProfilesFromMemberProfileRows,
} from '@zengchaowu/shared/functions/im/adminImDexie/facade'

/**
 * useConversationManageSheet 的 app 侧依赖组装（apis / jwt / dexie）。
 * 各 app 的 Dexie 库名前缀由入口 configureAdminImDexie 注入，此处共用同一份装配。
 * 对应 Vue `packages/vue-ui/src/chatKit/lib/conversationManageSheetDeps.ts`。
 */
export function createConversationManageSheetDeps(): ConversationManageSheetDeps {
  return {
    imApi: useImApi() as unknown as ConversationManageSheetDeps['imApi'],
    getCurrentUserId: getAuthSub,
    dexie: {
      getAdminImDb,
      imDbGetConversation,
      imDbGetConversationPref,
      imDbGetUserProfilesBulk,
      imDbUpsertConversationPref,
      imDbUpsertConversations,
      imDbUpsertProfilesFromMemberProfileRows,
    } as unknown as ConversationManageSheetDeps['dexie'],
  }
}