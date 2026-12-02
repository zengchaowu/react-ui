import type { MouseEvent as ReactMouseEvent } from 'react'
import type { CwTreeNode } from '../CwTree/types'
import type { GitTreeDecoration } from '@zengchaowu/shared/functions/git/gitTypes'

/** BsCodeWorkspaceFileTreePanel 对外契约：工作区文件树（Git 装饰 / 重命名）。 */
export interface BsCodeWorkspaceFileTreePanelProps {
  /** 树数据 */
  treeData: CwTreeNode[]
  /** 懒加载子节点 */
  loadTreeData?: (node: CwTreeNode) => Promise<CwTreeNode[]>
  /** 硬刷新令牌（重挂 CwTree） */
  treeReloadToken?: number
  /** 软刷新：保留展开，重拉已展开懒加载目录 */
  treeLazyReloadToken?: number
  /** 无数据时提示「先绑定目录」而非「暂无文件」 */
  showBindHintWhenEmpty: boolean
  /** 外层已有「文件 / 搜索」切换时隐藏标题 */
  hideTitle?: boolean
  /** 本机工作区根目录绝对路径（hover title 拼完整路径） */
  localRootAbs?: string | null
  /** 路径 → Git 装饰 */
  gitStatusForPath?: (path: string) => GitTreeDecoration | null
  /** 正在原地重命名的相对路径 */
  renamingPath?: string | null
  /** 提交重命名，返回是否成功 */
  commitRename?: (newName: string) => Promise<boolean>
  /** 取消重命名 */
  cancelRename?: () => void
  /** 文件树根节点 key（不参与 Git 装饰与重命名） */
  rootKey?: string
  /** 等价 Vue `v-model:treeSelectedKeys` */
  treeSelectedKeys: (string | number)[]
  /** 等价 Vue `@update:treeSelectedKeys` */
  onTreeSelectedKeysChange?: (keys: (string | number)[]) => void
  /** 等价 Vue `@pin-file` */
  onPinFile?: (path: string) => void
  /** 等价 Vue `@node-contextmenu` */
  onNodeContextmenu?: (node: CwTreeNode, event: ReactMouseEvent<HTMLElement>) => void
}