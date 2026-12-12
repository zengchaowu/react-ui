import type { Meta, StoryObj } from '@storybook/react'
import { CwTree } from './CwTree'
import {
  basicTreeData,
  buildLargeTreeForVirtualScroll,
  createLazyLoadData,
  customIconComponentTreeData,
  customIconSlotTreeData,
  fileSystemTree,
  lazyRootData,
  treeDataWithIcons,
} from './__fixtures__/treeData'
import {
  TreeSlotsStory,
  renderIconBadgeTree,
  renderIconSlotTree,
  renderTreeCard,
  renderTreeSizesStory,
  renderVirtualScrollStory,
} from './__fixtures__/treeStoryRender'
import { withSlotsStoryParameters } from '../../storybook/slotStory'

const meta: Meta<typeof CwTree> = {
  title: '1. Components/Display/CwTree',
  component: CwTree,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          'CwTree 是一个树形组件，用于展示层级结构数据。支持展开/折叠、节点选择、复选框、键盘导航等功能。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    data: {
      control: { type: 'object' },
      description: '树形数据',
    },
    defaultExpandAll: {
      control: { type: 'boolean' },
      description: '是否默认展开所有节点',
    },
    defaultExpandedKeys: {
      control: { type: 'object' },
      description: '默认展开的节点 key 数组',
    },
    expandedKeys: {
      control: { type: 'object' },
      description: '受控的展开节点 key 数组',
    },
    defaultSelectedKeys: {
      control: { type: 'object' },
      description: '默认选中的节点 key 数组',
    },
    selectedKeys: {
      control: { type: 'object' },
      description: '受控的选中节点 key 数组',
    },
    defaultCheckedKeys: {
      control: { type: 'object' },
      description: '默认勾选的节点 key 数组',
    },
    checkedKeys: {
      control: { type: 'object' },
      description: '受控的勾选节点 key 数组',
    },
    checkable: {
      control: { type: 'boolean' },
      description: '是否显示复选框',
    },
    selectable: {
      control: { type: 'boolean' },
      description: '是否可选择',
    },
    multiple: {
      control: { type: 'boolean' },
      description: '是否允许多选（默认 true）；false 为单选模式',
    },
    showLine: {
      control: { type: 'boolean' },
      description: '是否显示连接线',
    },
    showIcon: {
      control: { type: 'boolean' },
      description: '是否显示图标',
    },
    switcherIcon: {
      control: { type: 'boolean' },
      description: '节点前是否显示展开/折叠图标',
    },
    reserveLeafSwitcherSpace: {
      control: { type: 'boolean' },
      description:
        '叶子是否预留箭头列空白（默认 true）；false 时叶子与同层文件夹箭头左对齐',
    },
    expandOnClickNode: {
      control: { type: 'boolean' },
      description: '点击节点时是否展开/折叠（默认 false）',
    },
    folderSelectable: {
      control: { type: 'boolean' },
      description: '文件夹（有子节点的节点）是否可选中（默认 true）',
    },
    highlightParentOnChildSelected: {
      control: { type: 'boolean' },
      description: '子元素选中时，父文件夹是否高亮（默认 false）',
    },
    accordion: {
      control: { type: 'boolean' },
      description: '手风琴模式，同级节点最多只能有一个展开（默认 false）',
    },
    indentSize: {
      control: { type: 'number' },
      description: '节点缩进距离（像素）',
    },
    size: {
      control: { type: 'select' },
      options: ['small', 'medium', 'large'],
      description: '树形组件尺寸',
    },
    virtualScroll: {
      control: { type: 'boolean' },
      description: '虚拟滚动（仅渲染可见行；需根节点有明确高度）',
    },
    virtualBuffer: {
      control: { type: 'number' },
      description: '虚拟滚动上下缓冲行数',
    },
    onNodeClick: { action: 'nodeClick' },
    onNodeSelect: { action: 'nodeSelect' },
    onNodeCheck: { action: 'nodeCheck' },
    onNodeExpand: { action: 'nodeExpand' },
  },
}

export default meta
type Story = StoryObj<typeof CwTree>

export const Default: Story = {
  args: {
    data: basicTreeData,
    defaultExpandAll: false,
    selectable: true,
    checkable: false,
    showLine: false,
    showIcon: false,
    switcherIcon: true,
    indentSize: 24,
  },
  render: renderTreeCard(),
}

export const WithCheckbox: Story = {
  args: {
    data: basicTreeData,
    checkable: true,
    selectable: true,
    defaultExpandAll: false,
  },
  render: renderTreeCard(),
}

export const ExpandAll: Story = {
  args: {
    data: basicTreeData,
    defaultExpandAll: true,
    selectable: true,
  },
  render: renderTreeCard(),
}

export const WithLine: Story = {
  args: {
    data: basicTreeData,
    showLine: true,
    defaultExpandAll: true,
    selectable: true,
  },
  render: renderTreeCard(),
}

export const WithIcons: Story = {
  args: {
    data: treeDataWithIcons,
    showIcon: true,
    defaultExpandAll: true,
    selectable: true,
  },
  render: renderTreeCard(),
}

export const FileSystem: Story = {
  args: {
    data: fileSystemTree,
    showIcon: true,
    showLine: true,
    defaultExpandAll: false,
    selectable: true,
    checkable: false,
  },
  render: renderTreeCard(undefined, 350),
}

export const CheckboxAndSelect: Story = {
  args: {
    data: basicTreeData,
    checkable: true,
    selectable: true,
    defaultExpandAll: true,
  },
  render: renderTreeCard(),
}

export const CustomIndent: Story = {
  args: {
    data: basicTreeData,
    indentSize: 32,
    defaultExpandAll: true,
    selectable: true,
  },
  render: renderTreeCard(undefined, 350),
}

export const NoSwitcherIcon: Story = {
  args: {
    data: basicTreeData,
    switcherIcon: false,
    defaultExpandAll: true,
    selectable: true,
  },
  render: renderTreeCard(),
}

export const CustomIcon: Story = {
  args: {
    data: customIconSlotTreeData,
    showIcon: true,
    defaultExpandAll: true,
    selectable: true,
  },
  render: renderIconSlotTree,
}

export const CustomIconComponent: Story = {
  args: {
    data: customIconComponentTreeData,
    showIcon: true,
    defaultExpandAll: true,
    selectable: true,
  },
  render: renderIconBadgeTree,
}

export const ExpandOnClickNode: Story = {
  args: {
    data: basicTreeData,
    expandOnClickNode: true,
    defaultExpandAll: false,
    selectable: true,
    showLine: true,
  },
  render: renderTreeCard('点击节点本身可以展开/折叠（expandOnClickNode: true）'),
}

export const Accordion: Story = {
  args: {
    data: basicTreeData,
    accordion: true,
    defaultExpandAll: false,
    selectable: true,
    showLine: true,
  },
  render: renderTreeCard('手风琴模式：同级节点最多只能有一个展开（accordion: true）'),
}

export const FolderNotSelectable: Story = {
  args: {
    data: basicTreeData,
    folderSelectable: false,
    defaultExpandAll: false,
    selectable: true,
    showLine: true,
  },
  render: renderTreeCard(
    '文件夹不可选中：只有叶子节点（无子节点）可以选中（folderSelectable: false）',
  ),
}

export const HighlightParentOnChildSelected: Story = {
  args: {
    data: basicTreeData,
    highlightParentOnChildSelected: true,
    defaultExpandAll: true,
    selectable: true,
    showLine: true,
  },
  render: renderTreeCard(
    '子元素选中时，父文件夹高亮：选中子节点时，父文件夹会高亮显示（文字和图标变色，但不添加背景）（highlightParentOnChildSelected: true）',
  ),
}

export const WithSlots: Story = {
  parameters: withSlotsStoryParameters,
  render: () => <TreeSlotsStory />,
}

export const SingleSelect: Story = {
  args: {
    data: basicTreeData,
    selectable: true,
    multiple: false,
    defaultExpandAll: true,
    showLine: true,
  },
  render: renderTreeCard('单选模式：整棵树最多只能选中一个（multiple: false）'),
}

export const Sizes: Story = {
  args: {
    data: basicTreeData,
    defaultExpandAll: true,
    selectable: true,
    checkable: false,
    showLine: false,
    showIcon: false,
    switcherIcon: true,
    indentSize: 24,
  },
  render: renderTreeSizesStory,
}

export const LazyLoadChildren: Story = {
  args: {
    data: lazyRootData,
    selectable: true,
    multiple: false,
    size: 'small',
    showLine: true,
    loadData: createLazyLoadData(),
  },
  render: renderTreeCard(
    '点击分支展开，约 500ms 后加载子节点；展开「前端组」会再懒加载一层。',
    360,
  ),
}

export const VirtualScroll: Story = {
  args: {
    data: buildLargeTreeForVirtualScroll(),
    virtualScroll: true,
    virtualBuffer: 5,
    defaultExpandedKeys: ['root', 'node_modules'],
    selectable: true,
    multiple: false,
    folderSelectable: false,
    expandOnClickNode: true,
    size: 'small',
    indentSize: 14,
    showIcon: false,
    switcherIcon: true,
    reserveLeafSwitcherSpace: false,
  },
  parameters: {
    docs: {
      description: {
        story:
          '开启 `virtualScroll` 后仅渲染视口内可见行（适合 node_modules 等大目录）。根节点需有明确高度。',
      },
    },
  },
  render: renderVirtualScrollStory,
}