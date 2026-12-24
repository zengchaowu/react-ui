import { useMemo, type ComponentType } from 'react'
import { CwExcelEditor } from '../CwExcelEditor'
import type {
  CwExcelEditorCollab,
  CwExcelEditorProps,
  CwExcelSelection,
  CwExcelWorkbook,
} from '@zengchaowu/ui-shared/components/CwExcelEditor/types'
import type { BsYjsSheetEditorProps } from './types'

/**
 * react-ui 的 CwExcelEditor 目前只声明了 modelValue / onChange 等基础 props，
 * 协同相关的 onChange / onSelectionChange 与 vue 端 `update:selection` 是同一契约，
 * 这里按契约补齐类型后透传，表格侧补齐实现即可生效。
 */
type ExcelEditorWithCollabProps = CwExcelEditorProps & {
  className?: string
  onChange?: (workbook: CwExcelWorkbook) => void
  onSelectionChange?: (selection: CwExcelSelection | null) => void
}

const ExcelEditor = CwExcelEditor as unknown as ComponentType<ExcelEditorWithCollabProps>

/** 协同表格编辑器：工作簿交给 CwExcelEditor，撤销/重做与远端选区由宿主协同层提供 */
export default function BsYjsSheetEditor({ state, actions }: BsYjsSheetEditorProps) {
  const readonly = state.readonly === true
  /**
   * 协同断线 / 鉴权失效：宿主把表格切成只读。
   *
   * 工具栏不能跟着摘掉——高度一消失下方网格整块重排；
   * 保留工具栏并禁用按钮，恢复连接时布局也不再跳。文档工具栏同一个策略。
   */
  const collabBlocked = state.collabError != null || state.syncState === 'offline'

  /**
   * 协同模式把撤销/重做交给宿主的 Y.UndoManager：
   * 表格自身不压本地快照栈，撤回不会把别人的改动一起回滚。
   */
  const collab = useMemo<CwExcelEditorCollab>(
    () => ({
      undo: () => actions?.undo?.(),
      redo: () => actions?.redo?.(),
      canUndo: () => actions?.canUndo?.() ?? true,
      canRedo: () => actions?.canRedo?.() ?? true,
    }),
    [actions],
  )

  /** 远端选区交给表格自己按单元格绘制：不依赖 DOM 量坐标，虚拟滚动下也正确 */
  const remoteSelections = useMemo(
    () =>
      (state.selections ?? [])
        .filter((peer) => !peer.isSelf)
        .map((peer) => ({
          clientId: peer.clientId,
          sheet: peer.selection.sheet,
          row: peer.selection.row,
          col: peer.selection.col,
          name: peer.name,
          color: peer.color,
          avatar: peer.avatar,
        })),
    [state.selections],
  )

  return (
    <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-[var(--bg-color-container)]">
      {state.collabError ? (
        <p className="mx-3 mt-2 shrink-0 rounded border border-[var(--border-color)] bg-[var(--bg-color-secondarycontainer)] px-2 py-1.5 text-xs text-[var(--text-color-primary)]">
          {state.collabError}
        </p>
      ) : null}

      <ExcelEditor
        className="min-h-0 flex-1 !rounded-none !border-0"
        modelValue={state.workbook}
        headerRow={state.headerRow ?? false}
        mode={readonly ? 'preview' : 'edit'}
        readonly={readonly}
        readonlyToolbar={collabBlocked}
        collab={collab}
        remoteSelections={remoteSelections}
        uploadImage={state.uploadImage}
        onChange={(workbook) => actions?.changeWorkbook?.(workbook)}
        onSelectionChange={(selection) => actions?.selectionChange?.(selection)}
      />
    </div>
  )
}