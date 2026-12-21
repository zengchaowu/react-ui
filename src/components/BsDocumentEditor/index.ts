/**
 * 自研文档编辑器（react-ui）。
 *
 * 只通过子路径入口暴露：`@zengchaowu/react-ui/BsDocumentEditor`。
 * 契约（state / actions / 事件与表格、成员、头部类型）在 `@zengchaowu/ui-shared`，
 * 编辑语义在 `@zengchaowu/shared/functions/editor/doc`。
 */
export { BsDocumentEditor } from './BsDocumentEditor'
export type { BsDocumentEditorProps } from './BsDocumentEditor'
export { BsDocumentHeader } from './BsDocumentHeader'
export { BsDocumentOutline } from './BsDocumentOutline'
export type { BsDocumentOutlineProps } from './BsDocumentOutline'
export { BsDocumentTable } from './BsDocumentTable'
export type { BsDocumentTableProps } from './BsDocumentTable'
export { BsDocumentTableToolbar } from './BsDocumentTableToolbar'
export type { BsDocumentTableToolbarProps } from './BsDocumentTableToolbar'
export { BsDocumentTableAxisControls } from './BsDocumentTableAxisControls'
export type { BsDocumentTableAxisControlsProps } from './BsDocumentTableAxisControls'
export { BsDocumentMemberPopup } from './BsDocumentMemberPopup'
export { DocToolbarIcon } from './DocToolbarIcon'
export type { DocToolbarIconProps } from './DocToolbarIcon'
/** 插件运行时与节点视图注册表：宿主可扩展现有能力 */
export { createDocEditorPlugins } from '@zengchaowu/ui-shared/components/BsDocumentEditor/pluginRuntime'
export { registerDocAtomView, registerDocNodeView } from './nodeViews'
export type { DocNodeViewEntry } from './nodeViews'
export type { DocEditorPlugin, DocEditorPluginContext, DocNodeViewProps } from '@zengchaowu/ui-shared/components/BsDocumentEditor/plugins'
export type * from '@zengchaowu/ui-shared/components/BsDocumentEditor/types'
