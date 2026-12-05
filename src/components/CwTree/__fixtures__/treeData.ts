/** CwTree story 用到的树数据与懒加载 / 虚拟滚动构造器。 */
import type { CwTreeNode } from '../types'

/** 基础三层树（覆盖文件夹 / 叶子） */
export const basicTreeData: CwTreeNode[] = [
  {
    key: '1',
    label: '一级 1',
    children: [
      {
        key: '1-1',
        label: '二级 1-1',
        children: [
          { key: '1-1-1', label: '三级 1-1-1' },
          { key: '1-1-2', label: '三级 1-1-2' },
        ],
      },
      { key: '1-2', label: '二级 1-2' },
    ],
  },
  {
    key: '2',
    label: '一级 2',
    children: [
      { key: '2-1', label: '二级 2-1' },
      { key: '2-2', label: '二级 2-2' },
    ],
  },
  { key: '3', label: '一级 3' },
]

/** 节点自带 emoji 图标的树 */
export const treeDataWithIcons: CwTreeNode[] = [
  {
    key: '1',
    label: '文档',
    icon: '📄',
    children: [
      {
        key: '1-1',
        label: '工作文档',
        icon: '📁',
        children: [
          { key: '1-1-1', label: '项目计划.docx', icon: '📄' },
          { key: '1-1-2', label: '会议记录.md', icon: '📄' },
        ],
      },
      {
        key: '1-2',
        label: '个人文档',
        icon: '📁',
        children: [{ key: '1-2-1', label: '笔记.txt', icon: '📄' }],
      },
    ],
  },
  {
    key: '2',
    label: '图片',
    icon: '🖼️',
    children: [
      { key: '2-1', label: '照片', icon: '📷' },
      { key: '2-2', label: '截图', icon: '📸' },
    ],
  },
]

/** 文件系统示例树 */
export const fileSystemTree: CwTreeNode[] = [
  {
    key: 'root',
    label: '我的电脑',
    icon: '💻',
    children: [
      {
        key: 'c',
        label: 'C:',
        icon: '💾',
        children: [
          {
            key: 'programs',
            label: 'Program Files',
            icon: '📦',
            children: [
              { key: 'app1', label: 'Application 1', icon: '⚙️' },
              { key: 'app2', label: 'Application 2', icon: '⚙️' },
            ],
          },
          {
            key: 'users',
            label: 'Users',
            icon: '👤',
            children: [
              { key: 'user1', label: 'User 1', icon: '👤' },
              { key: 'user2', label: 'User 2', icon: '👤' },
            ],
          },
        ],
      },
      {
        key: 'd',
        label: 'D:',
        icon: '💾',
        children: [
          { key: 'games', label: 'Games', icon: '🎮' },
          { key: 'media', label: 'Media', icon: '🎬' },
        ],
      },
    ],
  },
]

/** 自定义 icon 插槽示例树 */
export const customIconSlotTreeData: CwTreeNode[] = [
  {
    key: '1',
    label: '文档',
    children: [
      { key: '1-1', label: '工作文档' },
      { key: '1-2', label: '个人文档' },
    ],
  },
  {
    key: '2',
    label: '图片',
    children: [
      { key: '2-1', label: '照片' },
      { key: '2-2', label: '截图' },
    ],
  },
]

/** extra 插槽示例树（比 icon 示例多一个顶层叶子） */
export const extraSlotTreeData: CwTreeNode[] = [...customIconSlotTreeData, { key: '3', label: '视频' }]

/** 自定义 icon 组件示例树 */
export const customIconComponentTreeData: CwTreeNode[] = [
  {
    key: '1',
    label: '设置',
    children: [
      { key: '1-1', label: '账户设置' },
      { key: '1-2', label: '隐私设置' },
    ],
  },
  {
    key: '2',
    label: '帮助',
    children: [
      { key: '2-1', label: '使用指南' },
      { key: '2-2', label: '常见问题' },
    ],
  },
]

/** 懒加载示例的根节点（子节点由 loadData 异步返回） */
export const lazyRootData: CwTreeNode[] = [
  { key: 'dept-1', label: '研发部', isLeaf: false },
  { key: 'dept-2', label: '市场部', isLeaf: false },
]

/** 懒加载示例：按节点 key 延迟 500ms 返回子节点 */
export function createLazyLoadData(): (node: CwTreeNode) => Promise<CwTreeNode[]> {
  return (node) =>
    new Promise<CwTreeNode[]>((resolve) => {
      window.setTimeout(() => {
        if (String(node.key) === 'dept-1') {
          resolve([
            { key: 'u-1', label: '成员 A (叶子)', isLeaf: true },
            { key: 'sub-1', label: '前端组', isLeaf: false },
          ])
          return
        }
        if (String(node.key) === 'dept-2') {
          resolve([{ key: 'u-2', label: '成员 B (叶子)', isLeaf: true }])
          return
        }
        if (String(node.key) === 'sub-1') {
          resolve([{ key: 'u-3', label: '成员 C (叶子)', isLeaf: true }])
          return
        }
        resolve([])
      }, 500)
    })
}

/** 虚拟滚动示例：约 800 行的 node_modules 结构 */
export function buildLargeTreeForVirtualScroll(): CwTreeNode[] {
  const packages: CwTreeNode[] = Array.from({ length: 400 }, (_, i) => ({
    key: `pkg-${i}`,
    label: `package-${String(i).padStart(3, '0')}`,
    isLeaf: false,
    children: [
      { key: `pkg-${i}-index`, label: 'index.js', isLeaf: true },
      { key: `pkg-${i}-pkg`, label: 'package.json', isLeaf: true },
    ],
  }))
  return [
    {
      key: 'root',
      label: 'WORKSPACE',
      isLeaf: false,
      labelStrong: true,
      children: [
        { key: 'node_modules', label: 'node_modules', isLeaf: false, children: packages },
        {
          key: 'src',
          label: 'src',
          isLeaf: false,
          children: [{ key: 'src-main', label: 'main.ts', isLeaf: true }],
        },
      ],
    },
  ]
}

/** `Sizes` story 的三档尺寸 */
export const treeSizes = [
  { value: 'small', label: '小号' },
  { value: 'medium', label: '中号' },
  { value: 'large', label: '大号' },
] as const