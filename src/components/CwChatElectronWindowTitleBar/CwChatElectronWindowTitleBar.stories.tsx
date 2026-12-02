import type { Meta, StoryObj } from '@storybook/react'
import CwChatElectronWindowTitleBar from './CwChatElectronWindowTitleBar'

const meta: Meta<typeof CwChatElectronWindowTitleBar> = {
  title: '1. Components/Chat/CwChatElectronWindowTitleBar',
  component: CwChatElectronWindowTitleBar,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          'Electron 聊天窗标题栏：窗口拖拽区 + 标题，`startSlot` / `endSlot` 可放品牌标记与窗口按钮；`title` 支持 getter 以便随项目名变化。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    title: { control: { type: 'text' } },
    background: { control: { type: 'select' }, options: ['default', 'container', 'transparent'] },
    titleSize: { control: { type: 'select' }, options: ['sm', 'md', 'lg'] },
    startSlot: { control: false },
    endSlot: { control: false },
  },
  args: {
    title: '朝夕',
    background: 'default',
    titleSize: 'md',
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const WithSlots: Story = {
  args: {
    startSlot: <span className="pl-3 text-sm text-[var(--text-color-secondary)]">朝夕</span>,
    endSlot: (
      <span className="flex items-center gap-2 pr-3 text-xs text-[var(--text-color-secondary)]">
        <span>—</span>
        <span>□</span>
        <span>×</span>
      </span>
    ),
  },
}