import type { ChatViewOutboundDeps, ChatViewOutboundDexieDeps } from './useChatViewOutboundDispatch'

export interface CreateChatViewOutboundDepsOptions {
  getCurrentUserId: () => string | null
  getSocket: ChatViewOutboundDeps['getSocket']
  dexie: ChatViewOutboundDexieDeps
}

/** 出站分发需要的站点依赖（登录用户、IM socket、Dexie 动作） */
export function createChatViewOutboundDeps(
  options: CreateChatViewOutboundDepsOptions,
): ChatViewOutboundDeps {
  return {
    getCurrentUserId: options.getCurrentUserId,
    getSocket: options.getSocket,
    dexie: options.dexie,
  }
}