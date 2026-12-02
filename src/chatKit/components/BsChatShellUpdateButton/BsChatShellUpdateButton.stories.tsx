import type { Meta, StoryObj } from '@storybook/react'
import BsChatShellUpdateButton from './BsChatShellUpdateButton'

const meta: Meta<typeof BsChatShellUpdateButton> = {
  title: '1. Components/Chat/BsChatShellUpdateButton',
  component: BsChatShellUpdateButton,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          '壳更新按钮：宿主注入 `run`（手动检查更新），组件只负责防重入与 `checking` 禁用态；`visible` 为 false 时不渲染。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    visible: { control: { type: 'boolean' } },
    run: { control: false },
  },
  args: {
    visible: true,
    run: async () => {},
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Hidden: Story = {
  args: { visible: false },
}

export const Checking: Story = {
  args: {
    // 模拟一次耗时检查：按钮进入禁用态
    run: () =>
      new Promise<void>((resolve) => {
        window.setTimeout(resolve, 2000)
      }),
  },
}