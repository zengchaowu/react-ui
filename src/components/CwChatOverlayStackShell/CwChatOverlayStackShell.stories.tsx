import type { Meta, StoryObj } from '@storybook/react'
import CwChatOverlayStackShell from './CwChatOverlayStackShell'

const banner = (text: string, className?: string) => (
  <div className={className}>{text}</div>
)

const meta: Meta<typeof CwChatOverlayStackShell> = {
  title: '1. Components/Chat/CwChatOverlayStackShell',
  component: CwChatOverlayStackShell,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          '弹层栈壳：`stack="list"` 展示 `listSlot`，`stack="detail"` 展示 `detailSlot`；两层按列绝对定位，切换由宿主状态驱动（对应 Vue 的 KeepAlive + 具名插槽）。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    stack: { control: { type: 'select' }, options: ['list', 'detail'] },
    pageClass: { control: { type: 'text' } },
    listSlot: { control: false },
    detailSlot: { control: false },
  },
  args: {
    stack: 'list',
    pageClass: 'flex h-full w-full flex-col',
    listSlot: banner('列表层：聊天记录 / 成员列表', 'p-4 text-sm'),
    detailSlot: banner('详情层：单条记录 / 成员资料', 'p-4 text-sm'),
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const List: Story = {}

export const Detail: Story = {
  args: { stack: 'detail' },
}