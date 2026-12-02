import type { Meta, StoryObj } from '@storybook/react'
import CwChatShellCachedRouterView from './CwChatShellCachedRouterView'

const meta: Meta<typeof CwChatShellCachedRouterView> = {
  title: '1. Components/Chat/CwChatShellCachedRouterView',
  component: CwChatShellCachedRouterView,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          'Vue 用 `RouterView` + `KeepAlive` 缓存壳层页面；React 无等价运行时（缓存需宿主路由库或自行保留状态），因此这里只原样渲染 `children`，`max` 仅用于 props 对齐。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    max: { control: { type: 'number', min: 1 } },
    children: { control: false },
  },
  args: {
    children: (
      <div className="flex h-full w-full items-center justify-center bg-[var(--bg-color-page)] text-xs text-[var(--text-color-secondary)]">
        当前路由页面（由宿主渲染）
      </div>
    ),
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}