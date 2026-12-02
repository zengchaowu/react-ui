import { createElement } from 'react'
import type { ChatMessageKnowledgeSource } from '@zengchaowu/shared/types/im-chat'
import { BsAiChatKnowledgeDocumentPreviewBody } from '../BsAiChatKnowledgeDocumentPreviewBody'
import { BsAiChatKnowledgeDocumentPreviewPage } from '../BsAiChatKnowledgeDocumentPreviewPage'
import { showDynamicDialog } from '../CwDynamicDialog/showDynamicDialog'
import { tryPushCwNarrowStackPage } from '../CwNarrowStackHost/registry'
import type { KnowledgeDocument } from './types'
import { translateCwText } from '../../i18n'
// 引入域文件以注册 aiChatList 文案，translateCwText 才能取到
import '../../i18n/domains/aiChatList'

/** 知识库文档预览依赖（由宿主注入文档拉取接口） */
export interface AiChatKnowledgeDocumentPreviewDeps {
  fetchDocument: (
    documentId: string,
    options?: { fetchFull?: boolean },
  ) => Promise<KnowledgeDocument>
}

/** 打开知识库文档预览：窄屏推站内页，宽屏复用动态弹窗 */
export function openAiChatKnowledgeDocumentPreview(
  source: ChatMessageKnowledgeSource,
  deps: AiChatKnowledgeDocumentPreviewDeps,
  opts?: { fetchFull?: boolean },
): void {
  const documentId = String(source.documentId ?? '').trim()
  if (!documentId) return

  const fetchFull = opts?.fetchFull !== false

  const stacked = tryPushCwNarrowStackPage(
    BsAiChatKnowledgeDocumentPreviewPage as unknown as Parameters<
      typeof tryPushCwNarrowStackPage
    >[0],
    {
      source,
      fetchFull,
      fetchDocument: deps.fetchDocument,
    },
  )
  if (stacked) return

  const title =
    String(source.title ?? '').trim() ||
    translateCwText('aiChatList.knowledge.pageTitle')
  showDynamicDialog({
    component: createElement(BsAiChatKnowledgeDocumentPreviewBody, {
      source,
      fetchFull,
      fetchDocument: deps.fetchDocument,
    }),
    config: {
      header: createElement(
        'div',
        {
          className:
            'px-4 py-3 text-sm font-medium text-[var(--text-color-primary)]',
        },
        title,
      ),
      bodyPadding: false,
      content: {
        class: 'w-[min(92vw,40rem)] max-w-[40rem]',
      },
    },
  })
}