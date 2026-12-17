import { useEffect, useRef, useState } from 'react'
import {
  applyWorkDocTableColumnWidths,
  deleteWorkDocTableColumns,
  deleteWorkDocTableRows,
  insertWorkDocTableColumnFitted,
  insertWorkDocTableRow,
  workDocTableColumnCount,
  resizeWorkDocTableColumn,
  resizeWorkDocTableRow,
  type WorkDocTableData,
} from '@zengchaowu/shared/functions/work/workDocTable'
import {
  type WorkDocTableInteractivityState,
  createWorkDocTableInteractivity,
} from '@zengchaowu/shared/functions/work/workDocTableInteractivity'
import { readDocTableData, readDocTableHeader } from '@zengchaowu/shared/functions/editor/doc/docTable'
import { docBlockEndPoint, docBlockStartPoint } from '@zengchaowu/shared/functions/editor/doc/docPoint'
import type { DocNode } from '@zengchaowu/shared/functions/editor/doc/docTypes'
import type { BsDocumentTableToolbarActions } from '@zengchaowu/ui-shared/components/BsDocumentEditor/types'
import { useBsDocumentEditorContext } from './context'
import { docPathKey } from './useDocEditorDom'
import { BsDocumentTable } from './BsDocumentTable'
import { BsDocumentTableToolbar } from './BsDocumentTableToolbar'
import { BsDocumentTableAxisControls } from './BsDocumentTableAxisControls'

export interface BsDocumentTableBlockProps {
  node: DocNode
  path: number[]
  /** 行内表格：跟随文字排版 */
  inline?: boolean
  /** 行内表格在块内的字符偏移 */
  atomStart?: number
  /** 整块被选中 */
  selected?: boolean
}

/**
 * 文档表格块：把表格节点画出来，并把工具栏 / 行列控制条的动作写回节点属性。
 *
 * 数据读写、行列增删、列宽行高换算全部来自 `@zengchaowu/shared` 的 `workDocTable` 与
 * `docTable`；本组件只做三件事：读节点属性、调 shared 算出新数据、通过控制器写回。
 */
export function BsDocumentTableBlock({
  node,
  path,
  inline = false,
  atomStart = 0,
  selected = false,
}: BsDocumentTableBlockProps) {
  const { controller, state, readonly } = useBsDocumentEditorContext()
  const hostRef = useRef<HTMLSpanElement | null>(null)
  /**
   * 表格的悬停 / 聚焦状态：事件监听、点到外部收起、状态去重都在 shared，
   * 这里只把状态接进 React 状态。
   */
  const [interactivity, setInteractivity] = useState<WorkDocTableInteractivityState>({ focused: false, hovered: false })
  const focused = interactivity.focused

  const data = readDocTableData(node)
  const header = readDocTableHeader(node)
  const rowCount = data?.rows.length ?? 0
  const colCount = data ? workDocTableColumnCount(data) : 0

  /** 表格可用宽度：优先取宿主容器，量不到时返回 0（shared 会原样返回数据） */
  function availableWidth(): number {
    return hostRef.current?.clientWidth ?? 0
  }

  function writeData(next: WorkDocTableData | null) {
    if (!next || next === data) return
    controller.execute({
      type: 'setNodeAttrs',
      path,
      attrs: { grid: JSON.stringify(next) },
    })
  }

  function toggleHeaderRow() {
    controller.execute({
      type: 'setNodeAttrs',
      path,
      attrs: { headerRow: !header.headerRow },
    })
  }

  function toggleHeaderColumn() {
    controller.execute({
      type: 'setNodeAttrs',
      path,
      attrs: { headerColumn: !header.headerColumn },
    })
  }

  function fitWidth() {
    if (!data) return
    writeData(applyWorkDocTableColumnWidths(data, 'fit', availableWidth()))
  }

  function evenColumns() {
    if (!data) return
    writeData(applyWorkDocTableColumnWidths(data, 'even', availableWidth()))
  }

  function deleteTable() {
    if (inline) {
      const blockPath = path.slice(0, -1)
      controller.execute({
        type: 'setSelection',
        selection: {
          anchor: { path: blockPath, offset: atomStart },
          head: { path: blockPath, offset: atomStart + 1 },
        },
      })
    } else {
      controller.execute({
        type: 'setSelection',
        selection: {
          anchor: docBlockStartPoint(path),
          head: docBlockEndPoint(state.doc, path),
        },
      })
    }
    controller.execute({ type: 'backspace' })
  }

  function insertRow(at: number) {
    if (!data) return
    writeData(insertWorkDocTableRow(data, at))
  }

  function deleteRow(at: number) {
    if (!data) return
    writeData(deleteWorkDocTableRows(data, at))
  }

  function insertColumn(at: number) {
    if (!data) return
    writeData(insertWorkDocTableColumnFitted(data, at, availableWidth()))
  }

  function deleteColumn(at: number) {
    if (!data) return
    writeData(deleteWorkDocTableColumns(data, at))
  }

  function resizeColumn(index: number, width: number) {
    if (!data) return
    const table = hostRef.current?.querySelector('table')
    writeData(
      resizeWorkDocTableColumn(data, index, {
        width,
        renderedWidth: table?.getBoundingClientRect().width ?? 0,
        availableWidth: availableWidth(),
      }),
    )
  }

  function resizeRow(index: number, height: number) {
    if (!data) return
    writeData(resizeWorkDocTableRow(data, index, height))
  }

  const toolbarState = { focused: focused || selected === true, headerRow: header.headerRow, headerColumn: header.headerColumn }
  const toolbarActions: BsDocumentTableToolbarActions = {
    fitWidth,
    evenColumns,
    toggleHeaderRow,
    toggleHeaderColumn,
    deleteTable,
  }

  /** 悬停 / 聚焦监听交给 shared；点到表格外部自动收起 */
  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const subscription = createWorkDocTableInteractivity({ host, document }, setInteractivity)
    return () => subscription.stop()
  }, [data])

  if (!data) return null

  return (
    <span
      ref={hostRef}
      className={[
        'work-doc-table bs-doc-table-block relative',
        inline ? 'inline-block w-full align-bottom' : 'block',
        selected && !readonly ? 'bs-doc-table-selected' : '',
      ].join(' ')}
      data-doc-path={inline ? undefined : docPathKey(path)}
      contentEditable={inline ? false : undefined}
      data-doc-atom={inline ? 'workDocTable' : undefined}
      data-doc-offset={inline ? atomStart : undefined}
    >
      <BsDocumentTable
        modelValue={data}
        headerRow={header.headerRow}
        headerColumn={header.headerColumn}
        readonly={readonly}
        onChange={writeData}
      />
      {!readonly ? (
        <BsDocumentTableToolbar state={toolbarState} actions={toolbarActions} />
      ) : null}
      {!readonly ? (
        <BsDocumentTableAxisControls
          rowCount={rowCount}
          colCount={colCount}
          controlsVisible={toolbarState.focused}
          onInsertRow={insertRow}
          onDeleteRow={deleteRow}
          onInsertColumn={insertColumn}
          onDeleteColumn={deleteColumn}
          onResizeColumn={resizeColumn}
          onResizeRow={resizeRow}
        />
      ) : null}
      {/* 块级表格右侧的光标槽：模型偏移 1 映射到这里，右侧交互区点击后光标显示在表格右边 */}
      {!inline ? (
        <span data-doc-block-caret className="bs-doc-block-caret" aria-hidden="true">
          {'\u200B'}
        </span>
      ) : null}
    </span>
  )
}

export default BsDocumentTableBlock
