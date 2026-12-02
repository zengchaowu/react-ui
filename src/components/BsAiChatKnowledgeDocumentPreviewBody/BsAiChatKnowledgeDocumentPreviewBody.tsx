import { useEffect, useRef, useState } from 'react'
import { CwLoading } from '../CwLoading'
import { CwMarkdown } from '../CwMarkdown'
import { apiErrorMessageFrom } from '@zengchaowu/shared/functions/api/apiErrorMessageFrom'
import type { ChatMessageKnowledgeSource } from '@zengchaowu/shared/types/im-chat'
import type { KnowledgeDocument } from './types'
import { useAiChatListText } from '../../i18n/domains/aiChatList'

export interface BsAiChatKnowledgeDocumentPreviewBodyProps {
  source: ChatMessageKnowledgeSource
  /** 文档加载实现（由宿主注入） */
  fetchDocument: (documentId: string) => Promise<KnowledgeDocument>
  /** 未登录分享页等场景仅展示 snippet，不请求接口 */
  fetchFull?: boolean
  /** 栈页铺满，去掉弹窗高度上限 */
  fill?: boolean
}

/** 知识库文档预览正文：标题 + Markdown / snippet 兜底 */
export function BsAiChatKnowledgeDocumentPreviewBody({
  source,
  fetchDocument,
  fetchFull,
  fill = false,
}: BsAiChatKnowledgeDocumentPreviewBodyProps) {
  const t = useAiChatListText()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [doc, setDoc] = useState<KnowledgeDocument | null>(null)

  /** 与 Vue `onMounted` 对齐：仅在挂载时请求一次 */
  const initialSourceRef = useRef(source)
  const initialFetchDocumentRef = useRef(fetchDocument)
  const initialFetchFullRef = useRef(fetchFull)

  useEffect(() => {
    if (initialFetchFullRef.current === false) return
    const run = async () => {
      setLoading(true)
      setError('')
      try {
        const next = await initialFetchDocumentRef.current(
          initialSourceRef.current.documentId,
        )
        setDoc(next)
      } catch (e) {
        setError(apiErrorMessageFrom(e) || t('aiChatList.knowledge.loadFailed'))
      } finally {
        setLoading(false)
      }
    }
    void run()
  }, [])

  function displayTitle(): string {
    return (
      doc?.title?.trim() ||
      source.title ||
      t('aiChatList.knowledge.documentFallbackTitle')
    )
  }

  return (
    <div
      className={[
        'flex min-h-0 flex-col gap-3 overflow-hidden p-4',
        fill ? 'h-full' : 'max-h-[min(70vh,36rem)] min-h-[8rem]',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="shrink-0">
        <h2 className="m-0 text-base font-medium text-[var(--text-color-primary)]">
          {displayTitle()}
        </h2>
        {source.snippet && !doc ? (
          <p className="mt-1 mb-0 text-xs text-[var(--text-color-secondary)] line-clamp-3">
            {source.snippet}
          </p>
        ) : null}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto text-sm text-[var(--text-color-primary)]">
        {loading ? (
          <div className="flex items-center justify-center py-10">
            <CwLoading type="spinner" size="small" />
          </div>
        ) : error ? (
          <p className="m-0 text-[var(--error-color-6)]">{error}</p>
        ) : doc?.content?.trim() ? (
          <CwMarkdown content={doc.content} />
        ) : source.snippet ? (
          <pre className="m-0 whitespace-pre-wrap break-words font-sans text-sm">
            {source.snippet}
          </pre>
        ) : (
          <p className="m-0 text-[var(--text-color-secondary)]">
            {t('aiChatList.knowledge.emptyBody')}
          </p>
        )}
      </div>
    </div>
  )
}

export default BsAiChatKnowledgeDocumentPreviewBody