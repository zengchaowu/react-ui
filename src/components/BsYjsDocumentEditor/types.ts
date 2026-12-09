import type { Editor } from '@zengchaowu/ui-shared-rich-text/core'
import type {
  BsDocumentAiFlash,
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
}

/** 「/」菜单项：label/description 由组件库 i18n 提供 */
export type BsDocumentSlashItem = {
  id: string
  label: string
  description: string
  keywords: string[]
  run: (editor: Editor) => void
}

/** 组件 props：宿主聚合状态注入 */
export interface BsYjsDocumentEditorProps {
  state: BsYjsDocumentEditorState
}