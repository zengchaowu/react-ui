import type { Editor } from '@zengchaowu/ui-shared-rich-text/core'

/**
 * 宿主注入的扩展（Underline / Link / TaskList / TextAlign）对应的链式命令。
 *
 * 组件库只提供 UI，不直接依赖这些扩展包，因此这里补一份命令声明，
 * 避免在组件内到处写类型断言；宿主未安装对应扩展时调用会抛错，由宿主保证扩展齐全。
 */
type DocEditorChain = {
  toggleBold(): DocEditorChain
  toggleItalic(): DocEditorChain
  toggleStrike(): DocEditorChain
  toggleUnderline(): DocEditorChain
  toggleBulletList(): DocEditorChain
  toggleOrderedList(): DocEditorChain
  toggleTaskList(): DocEditorChain
  toggleBlockquote(): DocEditorChain
  toggleCodeBlock(): DocEditorChain
  setParagraph(): DocEditorChain
  setHorizontalRule(): DocEditorChain
  setTextAlign(align: 'left' | 'center' | 'right'): DocEditorChain
  extendMarkRange(name: string): DocEditorChain
  setTextSelection(range: { from: number; to: number }): DocEditorChain
  setLink(attrs: { href: string }): DocEditorChain
  unsetLink(): DocEditorChain
  insertContent(content: string): DocEditorChain
  deleteRange(range: { from: number; to: number }): DocEditorChain
  undo(): DocEditorChain
  redo(): DocEditorChain
  run(): boolean
}

/** 取一个已聚焦的链式命令代理（含宿主扩展命令） */
export function chainOf(editor: Editor): DocEditorChain {
  return editor.chain().focus() as unknown as DocEditorChain
}