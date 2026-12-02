import { createElement } from 'react'
import type { ChatMessageKnowledgeSource } from '@zengchaowu/shared/types/im-chat'
import { showDynamicDialog } from '../../components/CwDynamicDialog/showDynamicDialog'
import { translateCwText } from '../../i18n'
// 副作用：注册 aiChatList 域文案（本模块不在组件内，只能走 translateCwText）
import '../../i18n/domains/aiChatList'

/**
 * IM 引用来源预览：优先展示检索摘录（不强制拉全文，避免依赖知识库权限）。
 * 对应 Vue `openChatKnowledgeSourcePreview`。
 */
export function openChatKnowledgeSourcePreview(source: ChatMessageKnowledgeSource) {
  const documentId = String(source.documentId ?? '').trim()
  if (!documentId) return
  const title = String(source.title ?? '').trim() || translateCwText('aiChatList.knowledge.pageTitle')
  const snippet = String(source.snippet ?? '').trim()

  showDynamicDialog({
    component: createElement(
      'div',
      {
        className:
          'max-h-[min(70vh,28rem)] overflow-y-auto whitespace-pre-wrap break-words p-4 text-sm text-[var(--text-color-primary)]',
      },
      snippet || translateCwText('aiChatList.knowledge.snippetEmpty'),
    ),
    config: {
      header: createElement(
        'div',
        {
          className: 'px-4 py-3 text-sm font-medium text-[var(--text-color-primary)]',
        },
        title,
      ),
      bodyPadding: false,
      content: {
        class: 'w-[min(92vw,36rem)] max-w-[36rem]',
      },
    },
  })
}