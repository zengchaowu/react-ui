import type { Editor } from '@zengchaowu/ui-shared-rich-text/core'
import type { YjsDocSyncState } from '@zengchaowu/ui-shared/components/BsYjsDocumentEditor/types'

/**
 * BsYjsDocumentEditor 对外契约：宿主只负责把响应式状态聚合成 `state`，
 * 把回调聚合成 `actions`，组件里写 `<BsYjsDocumentEditor state={state} actions={actions} />` 即可。
 */
export type BsYjsDocumentEditorState = {
  /** Tiptap 编辑器实例（由宿主的协同 composable 创建） */
  editor: Editor | null
  title?: string
  ownerName?: string
  /** 宿主格式化好的创建时间文案（避免组件库依赖业务格式化函数） */
  createdAtLabel?: string
  readonly?: boolean
  /** 协同鉴权失败等错误提示，非空时置顶展示 */
  collabError?: string | null
  syncState?: YjsDocSyncState
}

export type BsYjsDocumentEditorActions = {
  /** 标题防抖提交与失焦提交 */
  updateTitle?: (title: string) => void
}

/** 「/」菜单项：label/description 由组件库 i18n 提供 */
export type BsDocumentSlashItem = {
  id: string
  label: string
  description: string
  keywords: string[]
  run: (editor: Editor) => void
}

/** 组件 props：state + actions 两个聚合对象 */
export interface BsYjsDocumentEditorProps {
  state: BsYjsDocumentEditorState
  actions?: BsYjsDocumentEditorActions
}