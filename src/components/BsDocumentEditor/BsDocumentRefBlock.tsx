/**
 * 跨文档引用块（React）：只读快照 + 来源信息 + 同步状态 + 打开原文 / 重试。
 *
 * 与 Vue 端对齐：快照复用 `BsDocumentNode` 递归渲染，整个卡片
 * `contentEditable={false}` 且吞掉 pointerdown，不允许在引用块内部直接编辑快照；
 * 内容更新只能来自 shared 运行时写回控制器。
 */
import type { DocNode } from '@zengchaowu/shared/functions/editor/doc/docTypes'
import { docRefBlockAttrs } from '@zengchaowu/shared/functions/editor/doc/docRefBlock'
import { docPathKey } from '@zengchaowu/ui-shared/components/BsDocumentEditor/dom/docDomMapping'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'
import { useBsDocumentEditorContext } from './context'
import { BsDocumentNode } from './BsDocumentNode'

export interface BsDocumentRefBlockProps {
  node: DocNode
  path: number[]
  selected?: boolean
}

export function BsDocumentRefBlock({ node, path, selected }: BsDocumentRefBlockProps) {
  const t = useCommonDocEditorText()
  const ctx = useBsDocumentEditorContext()

  const attrs = docRefBlockAttrs(node)
  const pathKey = docPathKey(path)
  const snapshotNodes = node.content ?? []

  const statusText =
    attrs.status === 'ready'
      ? t('commonDocEditor.refBlockStatusReady')
      : attrs.status === 'stale'
        ? t('commonDocEditor.refBlockStatusStale')
        : attrs.status === 'missing'
          ? t('commonDocEditor.refBlockStatusMissing')
          : attrs.status === 'error'
            ? t('commonDocEditor.refBlockStatusError')
            : t('commonDocEditor.refBlockStatusLoading')

  let updatedText = ''
  if (attrs.sourceUpdatedAt && Number.isFinite(attrs.sourceUpdatedAt)) {
    try {
      updatedText = new Date(attrs.sourceUpdatedAt).toLocaleString()
    } catch {
      updatedText = ''
    }
  }

  const canOpenSource =
    typeof ctx.refBlockSource?.openSourceDocument === 'function' || Boolean(attrs.sourceUrl)
  const showRetry = attrs.status === 'error' || attrs.status === 'missing'

  function openSource() {
    const opener = ctx.refBlockSource?.openSourceDocument
    if (typeof opener === 'function' && attrs.sourceDocId) {
      opener(attrs.sourceDocId, attrs.sourceBlockId)
      return
    }
    if (attrs.sourceUrl) window.open(attrs.sourceUrl, '_blank', 'noopener,noreferrer')
  }

  function retry() {
    ctx.retryRefBlock?.(attrs.sourceDocId, attrs.sourceBlockId)
  }

  return (
    <div
      data-doc-path={pathKey}
      data-doc-ref-block=""
      className={`bs-doc-ref-block relative my-[0.65em] rounded-lg border bg-[var(--bg-color-component)] ${
        selected ? 'border-[var(--brand-color-6)]' : 'border-[var(--border-color)]'
      }`}
      contentEditable={false}
      onPointerDown={(event) => {
        event.preventDefault()
        event.stopPropagation()
      }}
    >
      <div className="flex items-center gap-2 border-b border-[var(--border-color-secondary)] px-3 py-2">
        <span className="flex h-6 shrink-0 items-center rounded bg-[var(--brand-color-1)] px-1.5 text-[length:var(--font-size-caption)] font-semibold text-[var(--brand-color-6)]">
          {t('commonDocEditor.refBlockBadge')}
        </span>
        <span
          className="min-w-0 flex-1 truncate text-[length:var(--font-size-body)] font-medium text-[var(--text-color-primary)]"
          title={attrs.sourceTitle}
        >
          {attrs.sourceTitle || attrs.sourceDocId}
        </span>

        <span
          className={`bs-doc-ref-block__status flex shrink-0 items-center gap-1 text-[length:var(--font-size-caption)] text-[var(--text-color-secondary)] bs-doc-ref-block__status--${attrs.status}`}
          role="status"
          aria-live="polite"
        >
          <span className="bs-doc-ref-block__status-dot" aria-hidden="true" />
          <span className="whitespace-nowrap">{statusText}</span>
        </span>

        {showRetry ? (
          <button
            type="button"
            className="shrink-0 rounded px-1.5 py-0.5 text-[length:var(--font-size-caption)] text-[var(--brand-color-6)] hover:bg-[var(--bg-color-component-hover)]"
            onClick={(event) => {
              event.preventDefault()
              event.stopPropagation()
              retry()
            }}
          >
            {t('commonDocEditor.refBlockRetry')}
          </button>
        ) : null}
        {canOpenSource ? (
          <button
            type="button"
            className="shrink-0 rounded px-1.5 py-0.5 text-[length:var(--font-size-caption)] text-[var(--text-color-secondary)] hover:bg-[var(--bg-color-component-hover)] hover:text-[var(--brand-color-6)]"
            onClick={(event) => {
              event.preventDefault()
              event.stopPropagation()
              openSource()
            }}
          >
            {t('commonDocEditor.refBlockOpenSource')}
          </button>
        ) : null}
      </div>

      <div className="bs-doc-ref-block__snapshot px-3 py-2">
        {snapshotNodes.length ? (
          snapshotNodes.map((child, index) => (
            <BsDocumentNode key={index} node={child} path={[...path, index]} />
          ))
        ) : (
          <p className="m-0 py-2 text-[length:var(--font-size-caption)] text-[var(--text-color-secondary)]">
            {statusText}
          </p>
        )}
      </div>

      {updatedText || (attrs.status === 'error' && attrs.lastError) ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[var(--border-color-secondary)] px-3 py-1.5 text-[length:var(--font-size-caption)] text-[var(--text-color-tertiary)]">
          {updatedText ? (
            <span className="whitespace-nowrap">
              {t('commonDocEditor.refBlockUpdatedLabel')} {updatedText}
            </span>
          ) : null}
          {attrs.status === 'error' && attrs.lastError ? (
            <span
              className="min-w-0 flex-1 truncate text-[var(--danger-color-6)]"
              title={attrs.lastError}
            >
              {attrs.lastError}
            </span>
          ) : null}
        </div>
      ) : null}

      <span data-doc-block-caret className="bs-doc-block-caret" aria-hidden="true">
        {'\u200B'}
      </span>
    </div>
  )
}

export default BsDocumentRefBlock
