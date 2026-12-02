import { useCallback, useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import type { MessagesViewportScrollAnchor } from '@zengchaowu/shared/functions/dom/isMessagesViewportAtBottom'
import {
  MESSAGES_VIEWPORT_BOTTOM_EPS_PX,
  captureMessagesViewportScrollAnchor,
  isMessagesViewportAtBottom,
  restoreMessagesViewportScrollAfterPrepend,
} from '@zengchaowu/shared/functions/dom/isMessagesViewportAtBottom'
import {
  scheduleScrollRetries,
  scrollViewportToBottom,
} from '../components/CwInfiniteScroll/scrollViewport'

export {
  MESSAGES_VIEWPORT_BOTTOM_EPS_PX,
  captureMessagesViewportScrollAnchor,
  isMessagesViewportAtBottom,
  restoreMessagesViewportScrollAfterPrepend,
}
export type { MessagesViewportScrollAnchor }

/** 消息列表滚动能力（`CwChatMessageList` 实例满足该形状） */
export interface ChatMessagesPanelListHandle {
  getViewport: () => HTMLElement | null
}

/** 布局突变后（如进入/退出多选）恢复贴底，避免底部 meta 被裁切再弹回 */
export function schedulePreserveMessagesViewportBottom(
  viewport: HTMLElement | null | undefined,
  wasAtBottom: boolean,
): void {
  if (!viewport || !wasAtBottom) return
  scheduleScrollRetries(() => scrollViewportToBottom(viewport), { extendedRetries: true })
}

/**
 * 消息列表贴底检测 + 调度滚到底（与主会话页一致：仅当用户未上翻时才随流式/更新跟随）。
 * 图片等异步撑高的补滚由 `CwChatMessageList` 内部 ResizeObserver 处理。
 */
export function useChatMessagesPanelScroll(
  messageListRef: RefObject<ChatMessagesPanelListHandle | null>,
) {
  const [isAtBottom, setIsAtBottom] = useState(true)
  const isAtBottomRef = useRef(true)

  const patchAtBottom = useCallback((next: boolean) => {
    isAtBottomRef.current = next
    setIsAtBottom(next)
  }, [])

  const getViewport = useCallback(
    () => messageListRef.current?.getViewport() ?? null,
    [messageListRef],
  )

  const syncAtBottomFromUserScroll = useCallback(() => {
    const el = getViewport()
    if (!el) return
    patchAtBottom(isMessagesViewportAtBottom(el))
  }, [getViewport, patchAtBottom])

  const scrollToBottom = useCallback(() => {
    const el = getViewport()
    if (el) scrollViewportToBottom(el)
    patchAtBottom(true)
  }, [getViewport, patchAtBottom])

  /**
   * @param force 为 true 时始终滚到底（发消息、加载完成、切换会话等）；
   * 为 false 时仅当用户本就在底部时才滚，避免翻看历史时被流式打断。
   */
  const scheduleScrollToBottom = useCallback(
    (force = false) => {
      if (force) patchAtBottom(true)
      if (!force && !isAtBottomRef.current) return
      scheduleScrollRetries(
        () => {
          // 只信 isAtBottom（由用户滚动 sync）：内容增高时视口会短暂离底，
          // 用几何位置判断会误关贴底。用户上翻后 sync 会清掉标志，后续重试停掉。
          if (!force && !isAtBottomRef.current) return
          scrollToBottom()
        },
        { extendedRetries: force },
      )
    },
    [patchAtBottom, scrollToBottom],
  )

  const pinToBottom = useCallback(() => {
    patchAtBottom(true)
  }, [patchAtBottom])

  return {
    isAtBottom,
    getViewport,
    syncAtBottomFromUserScroll,
    scrollToBottom,
    scheduleScrollToBottom,
    pinToBottom,
  }
}

/** 末条消息 displaySpec 指纹：只关心会影响布局高度的变化，避免 Thought 流式刷贴底 */
export function chatMessageDisplaySpecScrollFingerprint(
  message:
    | {
        displaySpec?: {
          blocks?: ReadonlyArray<{ type?: string; props?: Record<string, unknown> }>
        }
      }
    | null
    | undefined,
): string {
  const blocks = message?.displaySpec?.blocks
  if (!blocks?.length) return ''
  return blocks
    .map((b) => {
      const type = String(b.type ?? '')
      const status = String(b.props?.status ?? '')
      const ended = String(b.props?.endedAt ?? '') ? '1' : '0'
      if (type === 'im.thought') {
        // Thought / Worked 默认折叠：正文变长不增高，勿用 contentLen 触发贴底
        const hasBody = String(b.props?.content ?? '').trim() ? '1' : '0'
        return `${type}:${hasBody}:${ended}`
      }
      if (type === 'im.agent_tool') {
        const id = String(b.props?.id ?? '')
        const name = String(b.props?.name ?? '')
          .trim()
          .toLowerCase()
        const stem = name.includes('.') ? name.slice(name.lastIndexOf('.') + 1) : name
        const prominent = stem === 'exec_command' || stem === 'run_terminal'
        if (prominent) {
          const resultLen = String(b.props?.resultPreview ?? '').length
          return `${type}:${id}:${status}:${ended}:${resultLen}`
        }
        // Explore 类折叠组：仅状态变化会影响标题行，忽略结果正文长度
        return `${type}:${id}:${status}:${ended}`
      }
      const contentLen = String(b.props?.content ?? '').length
      const resultLen = String(b.props?.resultPreview ?? '').length
      return `${type}:${contentLen}:${resultLen}:${status}:${ended}`
    })
    .join('|')
}

/**
 * 与 ChatView 相同：消息/流式/会话变化时触发「条件贴底滚动」；loading 结束后强制贴底一次。
 * prepend 更早消息（loadingOlder）时不触发，避免与 scroll anchor 冲突。
 */
export function useChatMessagesThreadAutoScrollWatch(opts: {
  loading: boolean
  loadingOlder?: boolean
  scheduleScrollToBottom: (force: boolean) => void
  /**
   * 用于触发重算的依赖。请传可稳定比较的值（推荐 string / number / boolean），
   * 避免每次渲染都返回新数组导致 Thinking 等高频更新无意义地反复贴底。
   */
  deps: unknown
}) {
  const { loading, loadingOlder = false, deps } = opts
  const scheduleRef = useRef(opts.scheduleScrollToBottom)
  scheduleRef.current = opts.scheduleScrollToBottom
  const prevLoadingRef = useRef(loading)

  useEffect(() => {
    if (loading || loadingOlder) return
    scheduleRef.current(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deps])

  /** 代码工作区等场景：父级 loading 结束后才挂载列表，首屏消息已就绪，需立即跑一次贴底 */
  useEffect(() => {
    const wasLoading = prevLoadingRef.current
    prevLoadingRef.current = loading
    if (!wasLoading || loading) return
    scheduleRef.current(true)
  }, [loading])
}