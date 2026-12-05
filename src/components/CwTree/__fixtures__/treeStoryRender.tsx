/**
 * CwTree story 的渲染辅助：固定宽度卡片外壳、图标插槽、尺寸对比、插槽演示与虚拟滚动容器。
 * 每个 story 只传参数，避免在 story 文件里重复十几行 JSX。
 */
import { useState } from 'react'
import type { ComponentProps, ReactNode } from 'react'
import { CwTree } from '../CwTree'
import CwIcon from '../../CwIcon/CwIcon'
import type { CwTreeNode } from '../types'
import { tokenSolidColors } from '@zengchaowu/ui-shared/assets/tokens/tokenSolidColors'
import { SlotStorySection } from '../../../storybook/SlotStorySection'
import {
  customIconSlotTreeData,
  extraSlotTreeData,
  treeSizes,
} from './treeData'

type TreeArgs = ComponentProps<typeof CwTree>

/** 插槽演示卡片的公共 class */
export const slotTreeWrapperClass = 'border border-[var(--border-color)] rounded-lg p-4'

/** 固定宽度边框卡片 */
export function TreeBox({
  width = 300,
  children,
}: {
  width?: number
  children: ReactNode
}) {
  return (
    <div
      style={{
        width,
        border: '1px solid var(--border-color)',
        padding: 16,
        borderRadius: 8,
      }}
    >
      {children}
    </div>
  )
}

/** 生成「卡片 + 可选说明行 + CwTree」的 render 函数 */
export function renderTreeCard(hint?: string, width = 300) {
  return (args: TreeArgs) => (
    <TreeBox width={width}>
      {hint ? (
        <div className="text-sm text-[var(--text-color-secondary)] mb-2">{hint}</div>
      ) : null}
      <CwTree {...args} />
    </TreeBox>
  )
}

/** 按 node.key 给文档 / 图片 / 其它三类 emoji 图标上色 */
export function renderDocIcon(node: CwTreeNode) {
  if (node.key === '1' || node.key === '1-1' || node.key === '1-2') {
    return <span className="text-[var(--brand-color-6)]">📄</span>
  }
  if (node.key === '2' || node.key === '2-1' || node.key === '2-2') {
    return <span className="text-[var(--success-color-6)]">🖼️</span>
  }
  return <span className="text-[var(--warning-color-6)]">📁</span>
}

/** `CustomIcon` story：自定义 icon 插槽 */
export function renderIconSlotTree(args: TreeArgs) {
  return (
    <TreeBox>
      <CwTree {...args} iconSlot={({ node }) => renderDocIcon(node)} />
    </TreeBox>
  )
}

/** `CustomIconComponent` story：用组件代替 emoji 的 icon 插槽 */
export function renderIconBadgeTree(args: TreeArgs) {
  const treeIconBadgeStyle = (key: string) => ({
    backgroundColor:
      key === '1' || key === '1-1' || key === '1-2'
        ? tokenSolidColors.brandColor6
        : tokenSolidColors.successColor6,
    color: tokenSolidColors.textColorAnti,
  })
  return (
    <TreeBox>
      <CwTree
        {...args}
        iconSlot={({ node }) => (
          <div
            className="inline-flex h-4 w-4 items-center justify-center rounded-sm [font-size:var(--font-size-xs)] font-bold"
            style={treeIconBadgeStyle(String(node.key))}
          >
            {node.key === '1' || node.key === '1-1' || node.key === '1-2' ? 'S' : 'H'}
          </div>
        )}
      />
    </TreeBox>
  )
}

/** `Sizes` story：同参数渲染三档尺寸 */
export function renderTreeSizesStory(args: TreeArgs) {
  return (
    <div className="flex flex-col gap-6">
      <div className="text-sm text-[var(--text-color-secondary)]">不同尺寸（size）</div>
      <div className="flex flex-col gap-4">
        {treeSizes.map((item) => (
          <TreeBox key={item.value} width={300}>
            <div className="text-xs text-[var(--text-color-secondary)] mb-2">{item.label}</div>
            <CwTree {...args} size={item.value} />
          </TreeBox>
        ))}
      </div>
    </div>
  )
}

/** `VirtualScroll` story：需要给根节点明确高度 */
export function renderVirtualScrollStory(args: TreeArgs) {
  return (
    <div
      style={{
        width: 320,
        height: 420,
        border: '1px solid var(--border-color)',
        borderRadius: 8,
        padding: 8,
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <p className="text-xs text-[var(--text-color-secondary)] mb-2 shrink-0">
        约 400 个包目录；展开后滚动应保持流畅。
      </p>
      <div className="min-h-0 flex-1">
        <CwTree {...args} className="h-full min-h-0" />
      </div>
    </div>
  )
}

const extraSlotTreeArgs = {
  data: extraSlotTreeData,
  switcherIcon: false,
  expandOnClickNode: true,
  defaultExpandAll: false,
  selectable: true,
  showLine: true,
} as const

/** `extra` 插槽演示：自定义展开箭头，展开时旋转 */
function ExtraSlotTreeDemo() {
  const [expandedKeys, setExpandedKeys] = useState<(string | number)[]>([])

  const handleExpand = (keys: (string | number)[]) => {
    setExpandedKeys(keys)
  }

  const handleToggle = (node: CwTreeNode) => {
    setExpandedKeys((prev) => {
      const next = new Set(prev)
      const isCurrentlyExpanded = next.has(node.key)

      if (isCurrentlyExpanded) {
        const removeNodeAndChildren = (targetNode: CwTreeNode) => {
          next.delete(targetNode.key)
          targetNode.children?.forEach((child) => {
            if (next.has(child.key)) {
              removeNodeAndChildren(child)
            }
          })
        }
        removeNodeAndChildren(node)
      } else {
        next.add(node.key)
      }
      return Array.from(next)
    })
  }

  const getIconStyles = (nodeKey: string | number) => {
    const expanded = expandedKeys.includes(nodeKey)
    return {
      className: `inline-flex items-center justify-center transition-transform duration-200 ${
        expanded ? 'transform rotate-0' : 'transform -rotate-90'
      }`,
      size: 0.75,
    }
  }

  return (
    <div className={slotTreeWrapperClass}>
      <CwTree
        {...extraSlotTreeArgs}
        expandedKeys={expandedKeys}
        onUpdateExpandedKeys={handleExpand}
        onNodeExpand={handleExpand}
        extraSlot={({ node }) => {
          if (!node.children || node.children.length === 0) return null
          const iconStyles = getIconStyles(node.key)
          return (
            <div
              role="button"
              tabIndex={0}
              className="flex h-4 w-4 cursor-pointer items-center justify-center text-[var(--text-color-placeholder)] transition-all hover:text-[var(--text-color-primary)]"
              onClick={(event) => {
                event.stopPropagation()
                handleToggle(node)
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ' || event.key === 'Spacebar') {
                  event.preventDefault()
                  event.stopPropagation()
                  handleToggle(node)
                }
              }}
            >
              <CwIcon
                name="common--dir--arrow-down-line"
                prefix="icon"
                size={iconStyles.size}
                className={iconStyles.className}
              />
            </div>
          )
        }}
      />
    </div>
  )
}

/** `WithSlots` story：同时演示 `icon` 与 `extra` 两个插槽 */
export function TreeSlotsStory() {
  return (
    <div className="flex w-[25rem] flex-col gap-8">
      <SlotStorySection slot="icon">
        <div className={slotTreeWrapperClass} style={{ width: 300 }}>
          <CwTree
            data={customIconSlotTreeData}
            showIcon
            defaultExpandAll
            selectable
            iconSlot={({ node }) => renderDocIcon(node)}
          />
        </div>
      </SlotStorySection>
      <SlotStorySection slot="extra">
        <ExtraSlotTreeDemo />
      </SlotStorySection>
    </div>
  )
}