import type { ProjectDocument } from '@zengchaowu/page-dsl'
import { useCommonDevtoolText as useCwText } from '../../i18n/domains/commonDevtool'

/** `DesignerShellPageList` 的 props：左栏「页面」区块 */
export interface DesignerShellPageListProps {
  /** 当前项目文档 */
  project: ProjectDocument
  /** 是否多页模式（显示项目名与整项目导出） */
  isMultiPage: boolean
  /** 只读：隐藏新增 / 删除 / 导出按钮 */
  readonly: boolean
  /** 切换页面 */
  onSelect: (pageId: string) => void
  /** 双击重命名页面 */
  onRename: (pageId: string) => void
  /** 删除页面 */
  onDelete: (pageId: string) => void
  /** 新增页面 */
  onAdd: () => void
  /** 导出整个项目 DSL */
  onExportProject: () => void
}

/**
 * 设计器左栏「页面」区块：页面列表 + 新增 / 删除 / 切换
 *
 * 从 CwPageDesignerShell 拆出的可视区块，行为与原内联实现一致。
 */
export function DesignerShellPageList({
  project,
  isMultiPage,
  readonly,
  onSelect,
  onRename,
  onDelete,
  onAdd,
  onExportProject,
}: DesignerShellPageListProps) {
  const t = useCwText()

  return (
    <section className="cw-block cw-block--pages">
      <header className="cw-block__head">
        <span className="cw-block__title">{t('designer.shell.page')}</span>
        {isMultiPage ? (
          <span className="cw-block__meta" title={project.name}>
            {project.name}
          </span>
        ) : null}
        <div className="cw-block__actions">
          {!readonly ? (
            <button className="cw-icon-btn" title={t('designer.shell.addPage')} onClick={onAdd}>
              ＋
            </button>
          ) : null}
          {isMultiPage ? (
            <button
              className="cw-icon-btn"
              title={t('designer.shell.exportProjectDsl')}
              onClick={onExportProject}
            >
              ⤓
            </button>
          ) : null}
        </div>
      </header>
      <div className="cw-block__body cw-page-list">
        {project.pages.map((item) => (
          <div
            key={item.id}
            className={['cw-page-item', item.id === project.activePageId ? 'is-active' : '']
              .filter(Boolean)
              .join(' ')}
            title={t('designer.shell.renameHint', { title: item.title ?? '' })}
            onClick={() => onSelect(item.id!)}
            onDoubleClick={() => onRename(item.id!)}
          >
            <span className="cw-page-item__icon">📄</span>
            <span className="cw-page-item__name">
              {item.title ?? t('designer.shell.untitledPage')}
            </span>
            {project.pages.length > 1 && !readonly ? (
              <button
                className="cw-page-item__remove"
                title={t('designer.shell.deletePage')}
                onClick={(event) => {
                  event.stopPropagation()
                  onDelete(item.id!)
                }}
              >
                ×
              </button>
            ) : null}
          </div>
        ))}
        {!readonly ? (
          <button className="cw-page-add" onClick={onAdd}>
            {t('designer.shell.newPageButton')}
          </button>
        ) : null}
      </div>
    </section>
  )
}