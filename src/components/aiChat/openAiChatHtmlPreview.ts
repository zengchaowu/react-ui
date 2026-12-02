import { createElement } from 'react'
import { translateCwText } from '../../i18n'
import { tryPushCwNarrowStackPage } from '../CwNarrowStackHost/registry'
import { showDynamicDialog } from '../CwDynamicDialog/showDynamicDialog'
import BsAiChatHtmlPreview from '../BsAiChatHtmlPreview/BsAiChatHtmlPreview'
import BsAiChatHtmlPreviewPage from '../BsAiChatHtmlPreviewPage/BsAiChatHtmlPreviewPage'
// 引入域文件以注册 aiChatList 文案，translateCwText 才能取到
import '../../i18n/domains/aiChatList'

/** HTML 代码块预览入参 */
export interface AiChatHtmlPreviewInput {
  /** HTML 源码快照 */
  code: string
}

/** 窄屏：push 一个全屏预览页；无栈宿主时退回浮层 */
export function openAiChatHtmlPreview(input: AiChatHtmlPreviewInput): void {
  const code = String(input.code ?? '')
  if (!code.trim()) return

  const stacked = tryPushCwNarrowStackPage(
    BsAiChatHtmlPreviewPage as unknown as Parameters<typeof tryPushCwNarrowStackPage>[0],
    { code },
  )
  if (stacked) return

  showDynamicDialog({
    component: createElement(
      'div',
      { className: 'flex h-[min(70vh,36rem)] min-h-0 flex-col' },
      createElement(BsAiChatHtmlPreview, { code, fill: true }),
    ),
    config: {
      headerTitle: translateCwText('aiChatList.htmlPreview.title'),
      bodyPadding: false,
      content: {
        class: 'w-[min(92vw,48rem)] max-w-[48rem]',
      },
    },
  })
}