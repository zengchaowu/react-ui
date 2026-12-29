/**
 * 自研文档编辑器在 react-ui 内部的上下文。
 *
 * 宿主只注入一个 `BsDocumentEditorState`，组件树内部通过 React context 共享
 * 控制器与只读开关，避免每层组件都重复声明 props。
 */
import { createContext, useContext } from 'react'
import type { MutableRefObject } from 'react'
import type { DocEditorState } from '@zengchaowu/shared/functions/editor/doc/docEditorState'
import type { DocEditorController } from '@zengchaowu/shared/functions/editor/doc/createDocEditorController'
import type {
  BsDocumentCodeExport,
  BsDocumentCodeHighlighter,
  BsDocumentCommentState,
  BsDocumentFormulaRenderer,
  BsDocumentImageOcrPort,
  BsDocumentImageUpload,
  BsDocumentMermaidRenderer,
  BsDocumentRefBlockSourcePort,
  BsDocumentSyncGroupPort,
} from '@zengchaowu/ui-shared/components/BsDocumentEditor/types'

/** 表格单元格内嵌编辑器的编辑作用域：外层工具栏 / 链接弹窗据此把操作路由到当前单元格 */
export interface BsDocumentEditorCellScope {
  controller: DocEditorController
  state: DocEditorState
}

/** 编辑器内部上下文 */
export interface BsDocumentEditorContextValue {
  /** 宿主持有的控制器：所有编辑动作都通过它执行 */
  controller: DocEditorController
  /** 当前状态快照；根组件订阅控制器后传下来，子组件只读 */
  state: DocEditorState
  /** 只读：正文不可编辑，工具栏与原子节点操作全部隐藏 */
  readonly: boolean
  /** 是否正在拖选：拖选期间图片只显示高亮边框，隐藏手柄与上方工具条 */
  selecting: boolean
  /** 空文档占位文案 */
  placeholder: string
  /** 代码高亮（宿主注入，组件库不依赖 highlight.js） */
  highlightCode?: BsDocumentCodeHighlighter
  /** 公式渲染（宿主注入，组件库不依赖 KaTeX） */
  renderFormula?: BsDocumentFormulaRenderer
  /** Mermaid 图表渲染（宿主注入，组件库不依赖 Mermaid） */
  renderMermaid?: BsDocumentMermaidRenderer
  /** 代码块导出（宿主注入，右键菜单里的「导出」入口） */
  codeExport?: BsDocumentCodeExport
  /** 图片替换上传（宿主注入） */
  uploadImage?: BsDocumentImageUpload
  /** 图片 OCR 端口（宿主注入）；缺省时图片工具条 OCR 置灰 */
  imageOcr?: BsDocumentImageOcrPort
  /** 评论能力（宿主注入控制器与成员）；图片工具条评论入口据此启用 */
  comments?: BsDocumentCommentState
  /** 正在输入法合成的块路径：合成期间该块不重新渲染，避免打断 IME */
  composingKey: MutableRefObject<string | null>
  /**
   * 块的渲染 key：带版本号，提交浏览器直接改出来的内容（输入法 / 原生剪贴板）后
   * 递增，强制重挂这一块，保证 DOM 与模型一致（等价 ProseMirror 的重绘该节点）。
   */
  blockRenderKey: (path: readonly number[]) => string
  /** 把某个块滚到视口顶部：目录块点击跳转复用虚拟滚动的定位能力 */
  scrollToBlock: (path: readonly number[]) => void
  /** 当前正在编辑的表格单元格作用域；为 null 时表示编辑的是外层正文 */
  activeCellScope?: BsDocumentEditorCellScope | null
  /** 注册 / 注销当前单元格作用域（由 BsDocumentTable 在进入 / 退出编辑时调用） */
  setActiveCellScope?: (scope: BsDocumentEditorCellScope | null) => void
  /** 上报表格内光标 / 跨格选区，供协同层广播给其他端 */
  reportTablePresence?: (
    presence: import('@zengchaowu/shared/functions/collab/docCollabCursor').DocAwarenessTablePresence | null,
  ) => void
  /** 跨文档引用块来源端口（宿主注入）；缺省时引用块不展示打开原文 / 同步能力 */
  refBlockSource?: BsDocumentRefBlockSourcePort
  /** 重试某个跨文档引用来源（由编辑器根组件的 shared 运行时提供） */
  retryRefBlock?: (sourceDocId: string, sourceBlockId: string) => void
  /** 跨文档同步组端口（宿主注入）；缺省时同步块只保留文档内同步能力 */
  syncGroups?: BsDocumentSyncGroupPort | null
  /** 当前文档 id：同步组关联当前文档时使用 */
  docId?: string | null
}

/** 上下文对象 */
export const BsDocumentEditorContext = createContext<BsDocumentEditorContextValue | null>(null)

/** 取上下文：只在 BsDocumentEditor 内部使用，缺失即用法错误 */
export function useBsDocumentEditorContext(): BsDocumentEditorContextValue {
  const context = useContext(BsDocumentEditorContext)
  if (!context) {
    throw new Error('[bs-document-editor] context is missing: render inside BsDocumentEditor')
  }
  return context
}
