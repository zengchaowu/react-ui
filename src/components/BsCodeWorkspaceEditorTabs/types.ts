/** BsCodeWorkspaceEditorTabs 对外契约：编辑器标签条（脏标记 / 预览态）。 */
export interface BsCodeWorkspaceEditorTabsProps {
  /** 已打开的编辑器路径 */
  openEditorPaths: string[]
  /** 当前选中路径 */
  selectedPath: string | null
  /** 预览态标签（斜体） */
  previewEditorPath?: string | null
  /** 未保存（脏）文件路径；标签名前加 * */
  dirtyPath?: string | null
  /** 取路径文件名 */
  pathBasename: (path: string) => string
  /** 可选：自定义标签标题（如 Git Diff / Agent Browser 网页标题） */
  tabTitle?: (path: string) => string
  /**
   * 外部标题变更令牌（如 Agent Browser 的 document.title）。
   * tabTitle 为函数时，须靠此 prop 触发标签重算。
   */
  titleToken?: string
  /** 等价 Vue `@select` */
  onSelect?: (path: string) => void
  /** 等价 Vue `@close` */
  onClose?: (path: string) => void
  /** 等价 Vue `@close-others` */
  onCloseOthers?: (path: string) => void
  /** 等价 Vue `@close-to-the-right` */
  onCloseToTheRight?: (path: string) => void
  /** 等价 Vue `@close-all` */
  onCloseAll?: () => void
}