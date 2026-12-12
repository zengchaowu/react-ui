import type { Editor } from '@zengchaowu/ui-shared-rich-text/core'
import type {
  BsDocumentAiFlash,
  BsDocumentHeaderState,
  BsDocumentInsertHandlers,
  YjsDocSyncState,
} from '@zengchaowu/ui-shared/components/BsYjsDocumentEditor/types'
import type { DocToolbarIconName } from '@zengchaowu/ui-shared/components/BsYjsDocumentEditor/docToolbarIcons'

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

/** 插入面板分组：基础 / 通用 / 样式布局 / 数据 / 画板图形 */
export type BsDocumentInsertGroup = 'basic' | 'general' | 'layout' | 'data' | 'canvas'

/** 插入面板条目：由组件库按宿主能力决定可用或置灰 */
export type BsDocumentInsertItem = {
  id: string
  label: string
  group: BsDocumentInsertGroup
  icon: DocToolbarIconName
  /** 右侧快捷键提示，如 /tp */
  hint?: string
  /** 暂未支持：置灰并标注「即将支持」 */
  disabled?: boolean
  run?: () => void
}

/** 组件 props：宿主聚合状态注入 */
export interface BsYjsDocumentEditorProps {
  state: BsYjsDocumentEditorState
}