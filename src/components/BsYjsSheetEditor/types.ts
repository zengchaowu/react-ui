import type {
  CwExcelWorkbook,
  YjsDocSyncState,
  YjsSheetSelection,
  YjsSheetSelectionPeer,
} from '@zengchaowu/ui-shared/components/BsYjsSheetEditor/types'
import type { CwEditableImageUpload } from '@zengchaowu/ui-shared/components/CwEditableTable/types'

/**
 * BsYjsSheetEditor 对外契约：宿主只负责把响应式状态聚合成 `state`，
 * 把回调聚合成 `actions`，组件里写 `<BsYjsSheetEditor state={state} actions={actions} />` 即可。
 */
export type BsYjsSheetEditorState = {
  /** 本地 + 远端合并后的工作簿 */
  workbook: CwExcelWorkbook
  /** 只读：游客、reader、协同鉴权失败都走这里 */
  readonly?: boolean
  /** 协同鉴权失败等错误提示，非空时置顶展示 */
  collabError?: string | null
  syncState?: YjsDocSyncState
  /** 其他协作者的选区（用于在单元格上叠头像） */
  selections?: YjsSheetSelectionPeer[]
  /**
   * 首行是否为列标题。
   * @default false
   */
  headerRow?: boolean
  /** 图片上传能力：注入后单元格支持插图（与文档编辑器同一个上传函数） */
  uploadImage?: CwEditableImageUpload
}

export type BsYjsSheetEditorActions = {
  /** 单元格提交后的整本工作簿 */
  changeWorkbook?: (workbook: CwExcelWorkbook) => void
  /** 本地选区变化，宿主写进 awareness */
  selectionChange?: (selection: YjsSheetSelection | null) => void
  undo?: () => void
  redo?: () => void
  canUndo?: () => boolean
  canRedo?: () => boolean
}

/** 组件 props：state + actions 两个聚合对象 */
export interface BsYjsSheetEditorProps {
  state: BsYjsSheetEditorState
  actions?: BsYjsSheetEditorActions
}