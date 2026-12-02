import type { Meta, StoryObj } from '@storybook/react'
import BsChatStandaloneAppLayout from './BsChatStandaloneAppLayout'

const meta: Meta<typeof BsChatStandaloneAppLayout> = {
  title: '1. Components/Chat/BsChatStandaloneAppLayout',
  component: BsChatStandaloneAppLayout,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          '独立客户端根布局：`isElectronApp` 时顶部渲染 Electron 窗口标题栏（`productName`），内容区占满剩余高度；H5 / 小程序不渲染标题栏。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    productName: { control: { type: 'text' } },
    isElectronApp: { control: { type: 'boolean' } },
    children: { control: false },
  },
  args: {
    productName: '朝夕',
    isElectronApp: true,
    children: (
      <div className="flex h-full w-full items-center justify-center text-xs text-[var(--text-color-secondary)]">
        应用内容区
      </div>
    ),
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Electron: Story = {}

export const Web: Story = {
  args: { isElectronApp: false },
}