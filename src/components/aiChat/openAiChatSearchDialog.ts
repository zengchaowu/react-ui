import { createElement } from 'react'
import type { ConversationListSummaryHtmlEnv } from '@zengchaowu/shared/functions/im/imMessageListSummaryBody'
import type { AiChatSearchPayload } from '@zengchaowu/shared/types/ai-chat'
import { BsAiChatSearchOverlayBody } from '../BsAiChatSearchOverlayBody'
import { BsAiChatSearchPage } from '../BsAiChatSearchPage'
import { showDynamicDialog } from '../CwDynamicDialog/showDynamicDialog'
import { tryPushCwNarrowStackPage } from '../CwNarrowStackHost/registry'
import type { ShowDynamicDialogReturn } from '../CwDynamicDialog/showDynamicDialog'

/** 会话 / 消息搜索选择结果 */
export type AiChatSearchSelectPayload = {
  sessionId: string
  messageId?: string
}

/** 搜索弹窗依赖（由宿主注入接口与标题 HTML 环境） */
export interface AiChatSearchDialogDeps {
  search: (query: string) => Promise<AiChatSearchPayload>
  titleHtmlEnv: ConversationListSummaryHtmlEnv
}

/** 打开 AI 会话 / 消息搜索（窄屏推全页面，宽屏走 overlay） */
export function openAiChatSearchDialog(
  options: {
    initialQuery?: string
    onSelect: (payload: AiChatSearchSelectPayload) => void
    onClosed?: () => void
    /** 窄屏直出搜索页不播滑入转场（侧栏展开时调用，避免动画叠加错乱） */
    silentStackPush?: boolean
  },
  deps: AiChatSearchDialogDeps,
): ShowDynamicDialogReturn {
  let closing = false
  const notifyClosed = () => {
    if (closing) return
    closing = true
    options.onClosed?.()
  }

  const stacked = tryPushCwNarrowStackPage(
    BsAiChatSearchPage as unknown as Parameters<
      typeof tryPushCwNarrowStackPage
    >[0],
    {
      search: deps.search,
      initialQuery: options.initialQuery,
      titleHtmlEnv: deps.titleHtmlEnv,
      onSelect: (payload: AiChatSearchSelectPayload) => options.onSelect(payload),
    },
    options.silentStackPush ? { silent: true } : undefined,
  )
  if (stacked) {
    return {
      promise: stacked.promise.finally(notifyClosed),
      close: () => {
        notifyClosed()
        stacked.close()
      },
    }
  }

  const overlay: ShowDynamicDialogReturn = showDynamicDialog({
    component: createElement(BsAiChatSearchOverlayBody, {
      search: deps.search,
      initialQuery: options.initialQuery,
      titleHtmlEnv: deps.titleHtmlEnv,
      onClose: () => {
        notifyClosed()
        overlay.close()
      },
      onSelect: (payload: AiChatSearchSelectPayload) => {
        options.onSelect(payload)
      },
    }),
    config: {
      closeOnClickOutside: true,
      bodyPadding: false,
      bodyScroll: false,
      modalAlign: 'upper',
      content: {
        /** 覆盖 CwDynamicDialog 默认 max-w-lg / max-h-[90vh] */
        class:
          '!max-w-[min(100%,38rem)] !max-h-[min(72dvh,36rem)] flex w-full min-w-0 flex-col overflow-hidden',
      },
    },
  })

  return {
    promise: overlay.promise.finally(notifyClosed),
    close: () => {
      notifyClosed()
      overlay.close()
    },
  }
}