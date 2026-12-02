import type { CwTreeNode } from '../CwTree'

/** BsFileTreeNodeLabel 对外契约：文件树节点标签（含原地重命名与路径压缩展示）。 */
export interface BsFileTreeNodeLabelProps {
  /** 树节点 */
  node: CwTreeNode
  /** 节点名 class（文件树按类型着色） */
  labelClass: string
  /** hover 完整路径（对齐 VS Code 资源管理器） */
  hoverTitle?: string
  /** 正在原地重命名的相对路径 */
  renamingPath?: string | null
  /** 提交重命名，返回是否成功 */
  commitRename?: (newName: string) => Promise<boolean>
  /** 取消重命名 */
  cancelRename?: () => void
  /** 文件树根节点 key；命中时不参与重命名 */
  rootKey?: string
}