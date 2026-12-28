import { useCallback, useEffect, useRef, useState } from 'react'
import {
  appendWorkDocTableCellBlocks,
  applyWorkDocTableColumnWidths,
  clearWorkDocTableCell,
  deleteWorkDocTableColumns,
  deleteWorkDocTableRows,
  insertWorkDocTableColumnFitted,
  insertWorkDocTableRow,
  setWorkDocTableCellBlocks,
  setWorkDocTableCellText,
  workDocTableCellBlocks,
  workDocTableCellText,
  workDocTableColumnCount,
  resizeWorkDocTableColumn,
  resizeWorkDocTableRow,
  workDocTableRectMerges,
  type WorkDocTableData,
  type WorkDocTableRect,
} from '@zengchaowu/shared/functions/work/workDocTable'
import { copyHtmlAndPlainToClipboard } from '@zengchaowu/shared/functions/dom/copyHtmlAndPlainToClipboard'
import {
  readHtmlAndPlainFromClipboard,
  readTextFromClipboard,
} from '@zengchaowu/shared/functions/dom/copyTextToClipboard'
import { readDocHtml } from '@zengchaowu/shared/functions/editor/doc/docHtmlReader'
import { docToHtml } from '@zengchaowu/shared/functions/editor/doc/docHtmlWriter'
import { pickImageFiles } from '@zengchaowu/shared/functions/dom/pickImageFiles'
import {
  type WorkDocTableInteractivityState,
  createWorkDocTableInteractivity,
} from '@zengchaowu/shared/functions/work/workDocTableInteractivity'
import { readDocTableData, readDocTableHeader } from '@zengchaowu/shared/functions/editor/doc/docTable'
import { docBlockEndPoint, docBlockStartPoint } from '@zengchaowu/shared/functions/editor/doc/docPoint'
import {
  docLeafBlocks,
  isDocAtomOnlyBlock,
  isSameDocPath,
} from '@zengchaowu/shared/functions/editor/doc/docTree'
import type { DocNode, DocPoint } from '@zengchaowu/shared/functions/editor/doc/docTypes'
import type { DocTableCursorPresence } from '@zengchaowu/shared/functions/collab/docCollabCursor'
import type { BsDocumentTableToolbarActions } from '@zengchaowu/ui-shared/components/BsDocumentEditor/types'
import { useBsDocumentEditorContext } from './context'
import { docPathKey } from '@zengchaowu/ui-shared/components/BsDocumentEditor/dom/docDomMapping'
import {
  DOC_TABLE_EDIT_REQUEST_EVENT,
  type DocTableEditRequestDetail,
} from '@zengchaowu/ui-shared/components/BsDocumentEditor/dom/docTableEditRequest'
import { BsDocumentTable, type BsDocumentTableHandle } from './BsDocumentTable'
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
  const { controller, state, readonly, selecting, uploadImage, reportTablePresence } = useBsDocumentEditorContext()
  const hostRef = useRef<HTMLSpanElement | null>(null)
  const tableRef = useRef<BsDocumentTableHandle | null>(null)
  /**
   * 表格的悬停 / 聚焦状态：事件监听、点到外部收起、状态去重都在 shared，
   * 这里只把状态接进 React 状态。
   */
  const [interactivity, setInteractivity] = useState<WorkDocTableInteractivityState>({ focused: false, hovered: false })
  const focused = interactivity.focused
  /** 表格挂载窗口 / 行高变化版本号：驱动行列控制条重新测量 */
  const [tableLayoutRevision, setTableLayoutRevision] = useState(0)
  const notifyTableLayoutChange = useCallback(() => setTableLayoutRevision((value) => value + 1), [])
  /** 表格内当前选中的单元格矩形：操作条据此判断合并 / 拆分是否可用 */
  const [tableSelectionRect, setTableSelectionRect] = useState<WorkDocTableRect | null>(null)

  const data = readDocTableData(node)
  const latestDataRef = useRef(data)
  latestDataRef.current = data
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
      attrs: { table: next },
    })
  }

  /** 表格内光标 / 跨格选区：补上表格块路径后上报给协同层 */
  function handlePresenceChange(payload: DocTableCursorPresence | null) {
    if (!reportTablePresence) return
    if (!payload) {
      reportTablePresence(null)
      return
    }
    reportTablePresence({
      path: inline ? [...path.slice(0, -1)] : [...path],
      ...(inline ? { atomStart } : {}),
      ...payload,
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
    const next = insertWorkDocTableRow(data, at)
    tableRef.current?.applyStructureChange({ axis: 'row', kind: 'insert', at }, next)
    writeData(next)
  }

  function deleteRow(at: number) {
    if (!data) return
    const next = deleteWorkDocTableRows(data, at)
    tableRef.current?.applyStructureChange({ axis: 'row', kind: 'delete', at }, next)
    writeData(next)
  }

  function insertColumn(at: number) {
    if (!data) return
    const next = insertWorkDocTableColumnFitted(data, at, availableWidth())
    tableRef.current?.applyStructureChange({ axis: 'col', kind: 'insert', at }, next)
    writeData(next)
  }

  function deleteColumn(at: number) {
    if (!data) return
    const next = deleteWorkDocTableColumns(data, at)
    tableRef.current?.applyStructureChange({ axis: 'col', kind: 'delete', at }, next)
    writeData(next)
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

  function cellRichHtml(table: WorkDocTableData, row: number, col: number): string {
    return docToHtml({ type: 'doc', content: workDocTableCellBlocks(table, row, col) })
  }

  function copyCell(row: number, col: number) {
    if (!data) return
    const plain = workDocTableCellText(data, row, col)
    void copyHtmlAndPlainToClipboard(cellRichHtml(data, row, col), plain)
  }

  function clearCell(row: number, col: number) {
    if (!data) return
    writeData(clearWorkDocTableCell(data, row, col))
  }

  function insertCellText(row: number, col: number) {
    if (!data) return
    writeData(appendWorkDocTableCellBlocks(data, row, col, [{ type: 'paragraph' }]))
  }

  function insertCellCode(row: number, col: number) {
    if (!data) return
    writeData(appendWorkDocTableCellBlocks(data, row, col, [{ type: 'codeBlock' }]))
  }

  async function insertCellImage(row: number, col: number) {
    if (!latestDataRef.current || !uploadImage) return
    const files = (await pickImageFiles()) as unknown as File[]
    if (!files.length) return
    const nodes: DocNode[] = []
    for (const file of files) {
      const result = await uploadImage(file)
      // 图片是行内 atom：单元格里也包进段落，保证图片左右都能落光标与输入文本
      nodes.push({
        type: 'paragraph',
        content: [{ type: 'image', attrs: { src: result.publicUrl, alt: file.name } }],
      })
    }
    const current = latestDataRef.current
    if (!nodes.length || !current) return
    writeData(appendWorkDocTableCellBlocks(current, row, col, nodes))
  }

  function cutCell(row: number, col: number) {
    if (!data) return
    const plain = workDocTableCellText(data, row, col)
    void copyHtmlAndPlainToClipboard(cellRichHtml(data, row, col), plain).then((ok) => {
      const current = latestDataRef.current
      if (ok && current) writeData(clearWorkDocTableCell(current, row, col))
    })
  }

  async function pasteCell(row: number, col: number) {
    if (!data) return
    const payload = await readHtmlAndPlainFromClipboard()
    const current = latestDataRef.current
    if (!current) return
    if (payload?.html) {
      const blocks = readDocHtml(payload.html).content
      if (blocks.length) {
        writeData(setWorkDocTableCellBlocks(current, row, col, blocks))
        return
      }
    }
    if (payload?.text) {
      writeData(setWorkDocTableCellText(current, row, col, payload.text))
      return
    }
    const text = await readTextFromClipboard()
    const latest = latestDataRef.current
    if (text === null || !latest) return
    writeData(setWorkDocTableCellText(latest, row, col, text))
  }

  /** 选中范围超过一格才能合并 */
  const canMerge = !!tableSelectionRect && tableSelectionRect.rowSpan * tableSelectionRect.colSpan > 1
  /** 选中范围命中已有的合并区才能拆分 */
  const canUnmerge = !!(
    tableSelectionRect
    && data
    && workDocTableRectMerges(data, tableSelectionRect).length
  )
  const toolbarState = {
    focused: focused || selected === true,
    headerRow: header.headerRow,
    headerColumn: header.headerColumn,
    canMerge,
    canUnmerge,
  }
  const toolbarActions: BsDocumentTableToolbarActions = {
    fitWidth,
    evenColumns,
    toggleHeaderRow,
    toggleHeaderColumn,
    deleteTable,
    mergeCells: () => tableRef.current?.mergeSelection(),
    unmergeCells: () => tableRef.current?.unmergeSelection(),
  }

  /** 悬停 / 聚焦监听交给 shared；点到表格外部自动收起；同时接外层键盘的进入编辑请求 */
  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const handleEditRequest = (event: Event) => {
      const detail = (event as CustomEvent<DocTableEditRequestDetail>).detail
      const latest = latestDataRef.current
      if (!detail || !latest || readonly) return
      const topLeft = detail.corner === 'top-left'
      const row = topLeft ? 0 : latest.rows.length - 1
      const col = topLeft ? 0 : workDocTableColumnCount(latest) - 1
      if (row < 0 || col < 0) return
      event.preventDefault()
      tableRef.current?.beginCellEdit(row, col, topLeft ? 'start' : 'end')
    }
    host.addEventListener(DOC_TABLE_EDIT_REQUEST_EVENT, handleEditRequest)
    const subscription = createWorkDocTableInteractivity({ host, document }, setInteractivity)
    return () => {
      host.removeEventListener(DOC_TABLE_EDIT_REQUEST_EVENT, handleEditRequest)
      subscription.stop()
    }
  }, [data, readonly])

  /** 单元格内 Ctrl+A 升级到整表：退出格编辑，把外层选区设为整个表格块（行内表格选中节点区间） */
  function selectWholeTable() {
    if (readonly) return
    const selection = inline
      ? {
          anchor: { path: [...path.slice(0, -1)], offset: atomStart },
          head: { path: [...path.slice(0, -1)], offset: atomStart + 1 },
        }
      : {
          anchor: docBlockStartPoint(path),
          head: docBlockEndPoint(state.doc, path),
        }
    const body = hostRef.current?.closest<HTMLElement>('.bs-doc-body')
    body?.focus({ preventScroll: true })
    controller.execute({ type: 'setSelection', selection })
  }

  /** 把外层正文光标落到指定点（表格外槽 / 相邻块） */
  function focusBodyAt(point: DocPoint) {
    hostRef.current?.closest<HTMLElement>('.bs-doc-body')?.focus({ preventScroll: true })
    controller.execute({ type: 'setSelection', selection: { anchor: point, head: point } })
  }

  /**
   * 单元格内方向键走到表格边界：退出表格编辑。
   *
   * - 左右：右移停在表格的块后光标位（表格唯一的块外落点），再按左又回末格；
   *   左移回上一块末尾，与「块后光标位按左进入末格」构成闭环。
   * - 上下：落到相邻块；表格是首块 / 末块时补一个空段落接住光标。
   */
  function exitTable(direction: 'up' | 'down' | 'left' | 'right') {
    if (readonly) return
    const doc = state.doc
    if (inline) {
      const blockPath = path.slice(0, -1)
      const offset = direction === 'up' || direction === 'left' ? atomStart : atomStart + 1
      focusBodyAt({ path: [...blockPath], offset })
      return
    }
    if (direction === 'right') {
      focusBodyAt({ ...docBlockEndPoint(doc, path), affinity: 'block-right' })
      return
    }
    const leaves = docLeafBlocks(doc)
    const index = leaves.findIndex((leaf) => isSameDocPath(leaf.path, path))
    if (index < 0) return
    const backward = direction === 'up' || direction === 'left'
    const neighbor = leaves[index + (backward ? -1 : 1)]
    if (neighbor) {
      focusBodyAt(
        backward || (neighbor.node && isDocAtomOnlyBlock(neighbor.node))
          ? docBlockEndPoint(doc, neighbor.path)
          : docBlockStartPoint(neighbor.path),
      )
      return
    }
    if (backward) {
      // 表格是首块：在它前面补一个空段落接住光标
      hostRef.current?.closest<HTMLElement>('.bs-doc-body')?.focus({ preventScroll: true })
      controller.execute({ type: 'prependParagraph', path: [...path] })
      return
    }
    // 表格是最后一块：在它下面补一个空段落接住光标
    focusBodyAt(docBlockEndPoint(doc, path))
    controller.execute({ type: 'appendTrailingParagraph' })
  }

  if (!data) return null

  return (
    <span
      ref={hostRef}
      className={[
        'work-doc-table bs-doc-table-block relative',
        inline ? 'inline-block w-full align-bottom' : 'block',
        selected && !readonly ? 'bs-doc-table-selected' : '',
      ].join(' ')}
      data-doc-table
      data-doc-path={inline ? undefined : docPathKey(path)}
      contentEditable={inline ? false : undefined}
      data-doc-atom={inline ? 'workDocTable' : undefined}
      data-doc-offset={inline ? atomStart : undefined}
    >
      <BsDocumentTable
        ref={tableRef}
        modelValue={data}
        headerRow={header.headerRow}
        headerColumn={header.headerColumn}
        readonly={readonly}
        onChange={writeData}
        onLayoutChange={notifyTableLayoutChange}
        onSelectTable={selectWholeTable}
        onExitTable={exitTable}
        onPresenceChange={handlePresenceChange}
        onSelectionChange={setTableSelectionRect}
      />
      {!readonly ? (
        <BsDocumentTableToolbar state={toolbarState} actions={toolbarActions} />
      ) : null}
      {!readonly ? (
        <BsDocumentTableAxisControls
          rowCount={rowCount}
          colCount={colCount}
          layoutRevision={tableLayoutRevision}
          controlsVisible={toolbarState.focused}
          selecting={selecting}
          canInsertImage={Boolean(uploadImage)}
          onInsertRow={insertRow}
          onDeleteRow={deleteRow}
          onInsertColumn={insertColumn}
          onDeleteColumn={deleteColumn}
          onCopyCell={copyCell}
          onCutCell={cutCell}
          onPasteCell={pasteCell}
          onClearCell={clearCell}
          onInsertCellText={insertCellText}
          onInsertCellCode={insertCellCode}
          onInsertCellImage={insertCellImage}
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
