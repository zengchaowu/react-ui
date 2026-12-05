import type { StoryObj } from '@storybook/react'
import { CwTree } from './CwTree'
import meta from './__fixtures__/treeMeta'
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