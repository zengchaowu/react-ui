import { useCommonDevtoolText as useCwText } from '../../i18n/domains/commonDevtool'

/** `DesignerShellToast` 的 props：轻提示 */
export interface DesignerShellToastProps {
  /** 提示文案 */
  text: string
  /** 提示类型：ok 品牌色 / warn 错误色 */
  kind?: 'ok' | 'warn'
}

/**
 * 设计器轻提示（固定在画布上方，1.8s 后由 Shell 自动清除）
 */
export function DesignerShellToast({ text, kind }: DesignerShellToastProps) {
  return (
    <div
      className={[
        'fixed left-1/2 top-16 -translate-x-1/2 z-[var(--z-index-toast)] px-3 py-1.5 rounded-md text-sm text-[var(--text-color-anti)] shadow-lg transition-all pointer-events-none',
        kind === 'warn' ? 'bg-[var(--error-color-6)]' : 'bg-[var(--brand-color-6)]',
      ].join(' ')}
    >
      {text}
    </div>
  )
}

/** `DesignerShellJsonDialog` 的 props：DSL 导出弹窗 */
export interface DesignerShellJsonDialogProps {
  /** 导出范围：单页 / 整个项目 */
  scope: 'page' | 'project'
  /** 项目名（scope 为 project 时展示） */
  projectName: string
  /** 项目页面数（scope 为 project 时展示） */
  pageCount: number
  /** 当前页标题（scope 为 page 时展示） */
  pageTitle: string
  /** 已序列化的 DSL 文本 */
  json: string
  /** 关闭弹窗 */
  onClose: () => void
}

/**
 * 设计器 DSL 导出弹窗：只读展示序列化后的 PageDocument / ProjectDocument
 */
export function DesignerShellJsonDialog({
  scope,
  projectName,
  pageCount,
  pageTitle,
  json,
  onClose,
}: DesignerShellJsonDialogProps) {
  const t = useCwText()

  return (
    <div
      className="fixed inset-0 z-[var(--z-index-modal)] flex items-center justify-center bg-black/40"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="w-[640px] max-h-[80vh] flex flex-col rounded-lg border border-[var(--border-color)] bg-[var(--bg-color-container)] shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-2 border-b border-[var(--border-color)] text-sm font-medium text-[var(--text-color-primary)]">
          {scope === 'project' ? (
            <span>
              {t('designer.shell.projectDslTitle', { name: projectName, pages: pageCount })}
            </span>
          ) : (
            <span>{t('designer.shell.pageDslTitle', { title: pageTitle })}</span>
          )}
          <button
            onClick={onClose}
            className="h-6 w-6 rounded hover:bg-[var(--bg-color-component-hover)] text-[var(--text-color-secondary)]"
          >
            ×
          </button>
        </div>
        <pre className="flex-1 overflow-auto p-4 text-[0.6875rem] leading-relaxed font-mono text-[var(--text-color-secondary)] bg-[var(--bg-color-page)]">
          {json}
        </pre>
      </div>
    </div>
  )
}