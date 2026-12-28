/**
 * AI 改写建议面板（React 端）。
 *
 * 全部状态与动作都在 ui-shared 的 `DocAiSuggestionController` 里：拉取、差异、接受 / 拒绝；
 * 这里只做渲染，与 Vue 端同构。
 *
 * 卡片与评论卡片同一套对齐方式：纵向跟随目标段落。
 */
import type {
  DocAiSuggestionController,
  DocAiSuggestionSnapshot,
  DocAiSuggestionView,
} from '@zengchaowu/ui-shared/components/BsDocumentEditor/types'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'
import { useDocAnchoredCards } from './useDocAnchoredCards'

export interface BsDocumentAiSuggestionPanelProps {
  controller: DocAiSuggestionController
  snapshot: DocAiSuggestionSnapshot
  readonly?: boolean
  /** 建议 id → 目标段落的视口纵坐标：卡片按它对齐正文位置 */
  anchors?: Record<string, number>
  /** 点击建议条目：滚到正文里的目标段落 */
  onLocate: (suggestionId: string) => void
}

/** 一条建议的时间：按浏览器本地格式展示，避免再引入一套时间文案 */
function formatTime(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString()
}

export function BsDocumentAiSuggestionPanel({
  controller,
  snapshot,
  readonly,
  anchors,
  onLocate,
}: BsDocumentAiSuggestionPanelProps) {
  const t = useCommonDocEditorText()

  const { listRef, orderedItems: orderedSuggestions, cardSpacers, setCardRef } =
    useDocAnchoredCards<DocAiSuggestionView>({
      items: snapshot.items,
      getId: (item) => item.id,
      anchors,
    })

  /** 提出建议的 Agent：没有昵称时用内置文案兜底 */
  const agentName = (item: DocAiSuggestionView) =>
    item.agentName.trim() || t('commonDocEditor.aiSuggestionAgentFallback')

  const ghostClass =
    'rounded px-2 py-1 text-xs text-[var(--text-color-secondary)] hover:bg-[var(--bg-color-component-hover)] disabled:opacity-50'
  const primaryClass =
    'rounded bg-[var(--brand-color-6)] px-2 py-1 text-xs text-[var(--text-color-anti)] disabled:opacity-50'

  return (
    <div className="bs-doc-ai-suggestion-panel flex h-full min-h-0 flex-col">
      <div ref={listRef} className="min-h-0 flex-1 overflow-auto px-3 py-2">
        {snapshot.loading ? (
          <p className="py-6 text-center text-xs text-[var(--text-color-secondary)]">
            {t('commonDocEditor.aiSuggestionLoading')}
          </p>
        ) : !snapshot.items.length ? (
          <p className="py-6 text-center text-xs text-[var(--text-color-secondary)]">
            {t('commonDocEditor.aiSuggestionEmpty')}
          </p>
        ) : null}

        {orderedSuggestions.map((item) => (
          <article
            key={item.id}
            ref={setCardRef(item.id)}
            style={{ marginTop: `${cardSpacers[item.id] ?? 0}px` }}
            className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-color-container)] p-2.5"
          >
            <div
              className="mb-1 flex cursor-pointer items-center justify-between text-[0.6875rem] text-[var(--text-color-secondary)] hover:text-[var(--text-color-primary)]"
              title={t('commonDocEditor.aiSuggestionLocate')}
              onClick={() => onLocate(item.id)}
            >
              <span className="truncate font-medium">{agentName(item)}</span>
              <span>{formatTime(item.createdAt)}</span>
            </div>

            {item.removesBlock ? (
              <p className="mb-1 text-xs font-medium text-[var(--text-color-error)]">
                {t('commonDocEditor.aiSuggestionDeleteBlock')}
              </p>
            ) : null}

            {/* 差异：删除段删除线标红，新增段用浅底强调 */}
            <p className="text-[0.8125rem] leading-5 text-[var(--text-color-primary)]">
              {item.diff.map((part, index) => (
                <span
                  key={`${item.id}-${index}`}
                  className={
                    part.kind === 'remove'
                      ? 'text-[var(--text-color-error)] line-through'
                      : part.kind === 'add'
                        ? 'rounded bg-[var(--bg-color-secondarycontainer)]'
                        : undefined
                  }
                >
                  {part.text}
                </span>
              ))}
            </p>

            {readonly ? null : (
              <div className="mt-1 flex items-center justify-end gap-2">
                <button
                  type="button"
                  className={ghostClass}
                  disabled={snapshot.submittingId != null}
                  onClick={() => void controller.reject(item.id)}
                >
                  {t('commonDocEditor.aiSuggestionReject')}
                </button>
                <button
                  type="button"
                  className={primaryClass}
                  disabled={snapshot.submittingId != null}
                  onClick={() => void controller.accept(item.id)}
                >
                  {snapshot.submittingId === item.id
                    ? t('commonDocEditor.aiSuggestionLoading')
                    : t('commonDocEditor.aiSuggestionAccept')}
                </button>
              </div>
            )}
          </article>
        ))}
      </div>

      {snapshot.error ? (
        <p className="shrink-0 border-t border-[var(--border-color)] px-3 py-1.5 text-xs text-[var(--text-color-error)]">
          {snapshot.error === 'decide'
            ? t('commonDocEditor.aiSuggestionDecideFailed')
            : t('commonDocEditor.aiSuggestionFailed')}
        </p>
      ) : null}
    </div>
  )
}
