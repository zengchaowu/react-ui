import type { SceneAction } from './CwPageDesignerShell'
import { CwIcon } from '../CwIcon'
import { useCommonDevtoolText as useCwText } from '../../i18n/domains/commonDevtool'

/** `DesignerShellToolbar` 的 props：画布顶部工具栏 */
export interface DesignerShellToolbarProps {
  /** 场景专属按钮 */
  sceneActions?: SceneAction[]
  /** 执行场景按钮 */
  onRunSceneAction: (action: SceneAction) => void
  /** 当前选中节点类型，未选中为 null */
  selectedNodeType: string | null
  /** 只读：隐藏编辑类按钮 */
  readonly: boolean
  /** 可删除选中节点 */
  canDeleteSelected: boolean
  /** 剪贴板有内容且选中节点在 root 子树内 */
  canPaste: boolean
  /** 选中节点在页面 root 子树内（层节点不支持复制 / 移动类操作） */
  selectedInRootTree: boolean
  /** 可撤销 / 可重做 */
  canUndo: boolean
  canRedo: boolean
  /** 撤销 / 重做标签 */
  undoLabel: string
  redoLabel: string
  /** 组件库浮窗是否打开 */
  componentLibOpen: boolean
  /** 节点总数 */
  nodeCount: number
  onCopy: () => void
  onCut: () => void
  onPaste: () => void
  onDuplicate: () => void
  onDelete: () => void
  onUndo: () => void
  onRedo: () => void
  onToggleComponentLib: () => void
  onExportPage: () => void
  onReset: () => void
}

/**
 * 设计器画布顶部工具栏：场景按钮 + 选中节点操作 + 撤销/重做 + 组件库 / 导出 / 重置
 *
 * 从 CwPageDesignerShell 拆出的可视区块，行为与原内联实现一致。
 */
export function DesignerShellToolbar({
  sceneActions,
  onRunSceneAction,
  selectedNodeType,
  readonly,
  canDeleteSelected,
  canPaste,
  selectedInRootTree,
  canUndo,
  canRedo,
  undoLabel,
  redoLabel,
  componentLibOpen,
  nodeCount,
  onCopy,
  onCut,
  onPaste,
  onDuplicate,
  onDelete,
  onUndo,
  onRedo,
  onToggleComponentLib,
  onExportPage,
  onReset,
}: DesignerShellToolbarProps) {
  const t = useCwText()

  return (
    <div className="cw-toolbar">
      {/* 场景专属按钮 */}
      {sceneActions?.length ? (
        <>
          {sceneActions.map((action, index) => (
            <button
              key={index}
              onClick={() => onRunSceneAction(action)}
              title={action.tip || ''}
              className={[
                'cw-tool-btn',
                action.variant === 'primary' ? 'is-primary' : '',
                action.variant === 'danger' ? 'is-danger' : '',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              {action.label}
            </button>
          ))}
          <span className="cw-tool-divider" />
        </>
      ) : null}

      {/* 选中节点操作 */}
      {selectedNodeType && !readonly ? (
        <>
          <span className="cw-selected-chip">{selectedNodeType}</span>
          <button className="cw-tool-btn" onClick={onCopy} title={t('designer.shell.copyTitle')}>
            {t('designer.shell.copy')}
          </button>
          <button
            className="cw-tool-btn"
            onClick={onCut}
            disabled={!canDeleteSelected}
            title={t('designer.shell.cutTitle')}
          >
            {t('designer.shell.cut')}
          </button>
          <button
            className="cw-tool-btn"
            onClick={onPaste}
            disabled={!canPaste}
            title={t('designer.shell.pasteTitle')}
          >
            {t('designer.shell.paste')}
          </button>
          <button
            className="cw-tool-btn"
            onClick={onDuplicate}
            disabled={!selectedInRootTree}
            title={t('designer.shell.duplicateTitle')}
          >
            {t('designer.shell.duplicate')}
          </button>
          <button
            className="cw-tool-btn is-danger"
            onClick={onDelete}
            disabled={!canDeleteSelected}
            title={t('designer.shell.deleteTitle')}
          >
            {t('designer.shell.delete')}
          </button>
          <span className="cw-tool-divider" />
        </>
      ) : null}

      {/* 统计 / 通用 */}
      <span className="cw-toolbar__meta">
        {t('designer.shell.nodeCount', { count: nodeCount })}
        {selectedNodeType
          ? ` · ${t('designer.shell.selected', { type: selectedNodeType })}`
          : null}
      </span>
      <div className="cw-toolbar__right">
        <button
          className="cw-tool-btn is-icon"
          disabled={!canUndo}
          title={
            canUndo
              ? t('designer.shell.undoWithLabel', { label: undoLabel })
              : t('designer.shell.undoPlain')
          }
          aria-label={t('designer.shell.undo')}
          onClick={onUndo}
        >
          <CwIcon name="common--action--revert-line" prefix="icon" size={1.125} />
        </button>
        <button
          className="cw-tool-btn is-icon"
          disabled={!canRedo}
          title={
            canRedo
              ? t('designer.shell.redoWithLabel', { label: redoLabel })
              : t('designer.shell.redoPlain')
          }
          aria-label={t('designer.shell.redo')}
          onClick={onRedo}
        >
          <CwIcon
            name="common--action--revert-line"
            prefix="icon"
            size={1.125}
            style={{ transform: 'scaleX(-1)' }}
          />
        </button>
        <span className="cw-tool-divider" />
        {!readonly ? (
          <button
            className={['cw-tool-btn is-primary', componentLibOpen ? 'is-active' : '']
              .filter(Boolean)
              .join(' ')}
            title={t('designer.shell.openComponentLibrary')}
            onClick={onToggleComponentLib}
          >
            {t('designer.shell.componentLibrary')}
          </button>
        ) : null}
        <button className="cw-tool-btn" onClick={onExportPage}>
          {t('designer.shell.exportDsl')}
        </button>
        {!readonly ? (
          <button className="cw-tool-btn" onClick={onReset} title={t('designer.shell.resetTitle')}>
            {t('designer.shell.reset')}
          </button>
        ) : null}
      </div>
    </div>
  )
}