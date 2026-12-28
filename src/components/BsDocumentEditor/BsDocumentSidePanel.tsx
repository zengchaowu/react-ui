/**
 * 文档右侧栏容器（React 端）：评论 / AI 建议共用一条侧栏，顶部 tabs 切换。
 *
 * 只负责外壳（tabs、关闭按钮、滚动区域），内容由调用方按 tab 渲染。
 * 侧栏参与布局（不再浮在正文上），正文宽度变化会触发编辑器重新测量高亮。
 */
import type { ReactNode } from 'react'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'

/** 侧栏 tab：key 由调用方约定，label 已按当前语言取好 */
export interface BsDocumentSidePanelTab {
  key: string
  label: string
  /** 角标数字（未解决评论数 / 待处理建议数），0 或空不展示 */
  count?: number
}

export interface BsDocumentSidePanelProps {
  tabs: BsDocumentSidePanelTab[]
  /** 当前选中的 tab key */
  active: string
  onActiveChange: (key: string) => void
  onClose: () => void
  children?: ReactNode
}

export function BsDocumentSidePanel({
  tabs,
  active,
  onActiveChange,
  onClose,
  children,
}: BsDocumentSidePanelProps) {
  const t = useCommonDocEditorText()

  return (
    <aside
      className="bs-doc-side-panel flex w-[20rem] max-w-[45%] shrink-0 flex-col border-l border-[var(--border-color)] bg-[var(--bg-color-container)]"
      aria-label={t('commonDocEditor.commentTitle')}
    >
      <header className="flex h-10 shrink-0 items-center justify-between border-b border-[var(--border-color)] pl-3 pr-2">
        <div className="flex min-w-0 items-center gap-3" role="tablist">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={tab.key === active}
              data-tab-key={tab.key}
              onClick={() => onActiveChange(tab.key)}
              className={`relative -mb-px inline-flex h-10 items-center gap-1 whitespace-nowrap border-b-2 text-[0.8125rem] transition-colors ${
                tab.key === active
                  ? 'border-[var(--brand-color-6)] font-medium text-[var(--text-color-primary)]'
                  : 'border-transparent text-[var(--text-color-secondary)] hover:text-[var(--text-color-primary)]'
              }`}
            >
              {tab.label}
              {tab.count ? (
                <span className="text-[0.6875rem] font-normal text-[var(--text-color-secondary)]">
                  {tab.count}
                </span>
              ) : null}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-[var(--text-color-secondary)] hover:bg-[var(--bg-color-component-hover)]"
          aria-label={t('commonDocEditor.sidePanelClose')}
          title={t('commonDocEditor.sidePanelClose')}
          data-role="side-panel-close"
          onClick={onClose}
        >
          ×
        </button>
      </header>

      <div className="min-h-0 flex-1">{children}</div>
    </aside>
  )
}

export default BsDocumentSidePanel
