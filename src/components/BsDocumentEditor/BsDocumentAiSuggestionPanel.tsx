/**
 * AI 改写建议面板（React 端）。
 *
 * 全部状态与动作都在 ui-shared 的 `DocAiSuggestionController` 里：拉取、差异、接受 / 拒绝；
 * 这里只做渲染，与 Vue 端同构。
 */
import type {
  DocAiSuggestionController,
  DocAiSuggestionSnapshot,
  DocAiSuggestionView,
} from '@zengchaowu/ui-shared/components/BsDocumentEditor/types'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'

export interface BsDocumentAiSuggestionPanelProps {
  controller: DocAiSuggestionController
  snapshot: DocAiSuggestionSnapshot
  readonly?: boolean
  onClose: () => void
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
  onClose,
  onLocate,
}: BsDocumentAiSuggestionPanelProps) {
  const t = useCommonDocEditorText()

  /** 提出建议的 Agent：没有昵称时用内置文案兜底 */
  const agentName = (item: DocAiSuggestionView) =>
    item.agentName.trim() || t('commonDocEditor.aiSuggestionAgentFallback')

  const ghostClass =
    'rounded px-2 py-1 text-xs text-[var(--text-color-secondary)] hover:bg-[var(--bg-color-component-hover)] disabled:opacity-50'
  const primaryClass =
    'rounded bg-[var(--brand-color-6)] px-2 py-1 text-xs text-[var(--text-color-anti)] disabled:opacity-50'

  return (
    <aside
      className="bs-doc-ai-suggestion-panel absolute bottom-0 right-0 top-0 z-[var(--z-index-sticky)] flex w-[20rem] max-w-[85%] flex-col border-l border-[var(--border-color)] bg-[var(--bg-color-container)]"
      aria-label={t('commonDocEditor.aiSuggestionTitle')}
    >
      <header className="flex h-10 shrink-0 items-center justify-between border-b border-[var(--border-color)] px-3">
        <span className="text-sm font-semibold text-[var(--text-color-primary)]">
          {t('commonDocEditor.aiSuggestionTitle')}
          {snapshot.items.length ? (
            <span className="ml-1 text-xs font-normal text-[var(--text-color-secondary)]">
              {snapshot.items.length}
            </span>
          ) : null}
        </span>
        <button
          type="button"
          className="inline-flex h-6 w-6 items-center justify-center rounded text-[var(--text-color-secondary)] hover:bg-[var(--bg-color-component-hover)]"
          aria-label={t('commonDocEditor.aiSuggestionClose')}
          title={t('commonDocEditor.aiSuggestionClose')}
          onClick={onClose}
        >
          ×
        </button>
      </header>

      <div className="min-h-0 flex-1 overflow-auto px-3 py-2">
        {snapshot.loading ? (
          <p className="py-6 text-center text-xs text-[var(--text-color-secondary)]">
            {t('commonDocEditor.aiSuggestionLoading')}
          </p>
        ) : !snapshot.items.length ? (
          <p className="py-6 text-center text-xs text-[var(--text-color-secondary)]">
            {t('commonDocEditor.aiSuggestionEmpty')}
          </p>
        ) : null}

        {snapshot.items.map((item) => (
          <div
            key={item.id}
            className="mb-3 rounded-md border border-[var(--border-color)] p-2"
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
          </div>
        ))}
      </div>

      {snapshot.error ? (
        <p className="shrink-0 border-t border-[var(--border-color)] px-3 py-1.5 text-xs text-[var(--text-color-error)]">
          {snapshot.error === 'decide'
            ? t('commonDocEditor.aiSuggestionDecideFailed')
            : t('commonDocEditor.aiSuggestionFailed')}
        </p>
      ) : null}
    </aside>
  )
}
