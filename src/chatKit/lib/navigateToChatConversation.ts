import { assignChatConversationToWindowLocation } from '@zengchaowu/shared/functions/im/assignChatConversationToWindowLocation'
import { normalizeImConversationId } from '@zengchaowu/shared/functions/im/imConversationId'
import { setPendingChatConversation } from '@zengchaowu/shared/functions/im/imPendingOpenConversation'

type SelectConversationInAppHandler = (conversationId: string) => Promise<void>

type NavigateToConversationHandler = (conversationId: string) => void | Promise<void>

let inAppSelectConversation: SelectConversationInAppHandler | null = null

let appNavigate: NavigateToConversationHandler | null = null

let conversationFallbackHref: (() => string) | null = null

/** ChatView 挂载时注册：在消息页内直接选中会话（不依赖路由再同步）。卸载时传 null 清除。 */
export function bindChatSelectConversation(handler: SelectConversationInAppHandler | null): void {
  inAppSelectConversation = handler
}

/**
 * 宿主 SPA 路由绑定（等价 Vue 侧 `bindChatAppRouter`，React 不绑定具体 router 实现）。
 * 未绑定时退化为 window.location 跳转。
 */
export function bindChatConversationNavigate(handler: NavigateToConversationHandler | null): void {
  appNavigate = handler
}

/** 宿主路由的最小形态：vue-router 风格 `push` 或 react-router 风格 `navigate` */
export interface ChatAppRouterLike {
  /** vue-router 风格：`push({ path: '/', query: { c } })` */
  push?: (to: { path: string; query: { c: string } }) => void | Promise<void>
  /** react-router 风格：直接接收 href */
  navigate?: (href: string) => void | Promise<void>
  replace?: (href: string) => void | Promise<void>
}

/**
 * 主应用根组件挂载时绑定，供 DynamicDialog 等脱离主树的场景跳转会话。
 * 与 Vue `bindChatAppRouter(router)` 行为一致：跳到 `/?c=<conversationId>`。
 * 传 null 解绑。
 */
export function bindChatAppRouter(router: ChatAppRouterLike | null): void {
  if (!router) {
    bindChatConversationNavigate(null)
    return
  }
  if (router.push) {
    bindChatConversationNavigate((id) => router.push!({ path: '/', query: { c: id } }))
    return
  }
  const navigate = router.navigate ?? router.replace
  bindChatConversationNavigate(
    navigate ? (id) => navigate(`/?c=${encodeURIComponent(id)}`) : null,
  )
}

/** 微应用（如 contacts）绑定：无路由回退时跳转到聊天壳地址；默认回退当前 window.location.href */
export function bindChatConversationFallbackHref(resolve: (() => string) | null): void {
  conversationFallbackHref = resolve
}

/** 打开并选中会话：in-app 选中 > 宿主路由 > window.location 回退 */
export async function navigateToChatConversation(conversationId: string): Promise<void> {
  const id = normalizeImConversationId(conversationId)
  if (!id) return
  if (inAppSelectConversation) {
    await inAppSelectConversation(id)
    return
  }
  setPendingChatConversation(id)
  if (appNavigate) {
    await appNavigate(id)
    return
  }
  if (typeof window === 'undefined') return
  assignChatConversationToWindowLocation({
    conversationId: id,
    href: conversationFallbackHref ? conversationFallbackHref() : window.location.href,
    hash: window.location.hash,
    assign: (url) => window.location.assign(url),
    setHash: (hash) => {
      window.location.hash = hash
    },
  })
}