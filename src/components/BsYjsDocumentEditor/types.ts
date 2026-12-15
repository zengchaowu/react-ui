import type { Editor } from '@zengchaowu/ui-shared-rich-text/core'
import type {
  BsDocumentAiFlash,
  BsDocumentHeaderState,
  BsDocumentInsertHandlers,
  YjsDocSyncState,
} from '@zengchaowu/ui-shared/components/BsYjsDocumentEditor/types'

/** BsYjsDocumentEditor 对外契约：宿主把响应式状态聚合成 `state` 注入。 */
export type BsYjsDocumentEditorState = {
  /** Tiptap 编辑器实例（由宿主的协同 composable 创建） */
  editor: Editor | null
  readonly?: boolean
  /** 封面截图模式：压缩正文左右留白 */
  captureMode?: boolean
  /** 协同鉴权失败等错误提示，非空时置顶展示 */
  collabError?: string | null
  syncState?: YjsDocSyncState
  /** AI 刚改动的正文：token 变化时在正文里闪烁高亮新增内容 */
  aiFlash?: BsDocumentAiFlash
  /** 工具栏「插入」面板的宿主能力（图片 / 表格），未提供则对应条目置灰 */
  insert?: BsDocumentInsertHandlers
  /** 正文上方的标题区（大标题 + 作者 / 创建时间 / 字数），未提供则不渲染 */
  header?: BsDocumentHeaderState
}

/** 「/」菜单项：契约与条目生成都在富文本内核，组件库与宿主共用同一份 */
export type { BsDocumentSlashItem } from '@zengchaowu/ui-shared-rich-text/BsYjsDocumentEditor/slashItems'

/** 文档内嵌表格的数据模型：纯文本二维数组 + 列宽行高 + 列对齐，与 Excel 网格解耦 */
export type { BsDocumentTableData } from '@zengchaowu/ui-shared/components/BsYjsDocumentEditor/types'

/** 插入面板的条目契约在 ui-shared，三端共用同一份 */
export type {
  BsDocumentInsertGroup,
  BsDocumentInsertItem,
} from '@zengchaowu/ui-shared/components/BsYjsDocumentEditor/types'

/** 组件 props：宿主聚合状态注入 */
export interface BsYjsDocumentEditorProps {
  state: BsYjsDocumentEditorState
}