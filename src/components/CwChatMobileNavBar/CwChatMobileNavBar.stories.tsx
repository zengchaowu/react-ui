import type { Meta, StoryObj } from '@storybook/react'
import CwChatMobileNavBar from './CwChatMobileNavBar'

const meta: Meta<typeof CwChatMobileNavBar> = {
  title: '1. Components/Chat/CwChatMobileNavBar',
  component: CwChatMobileNavBar,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          '聊天窄屏顶栏：返回 / 关闭按钮 + 标题 + 右侧扩展插槽，`surface` 控制底色（默认 / 容器色）。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    title: { control: { type: 'text' } },
    backAriaLabel: { control: { type: 'text' } },
    leadingNav: { control: { type: 'select' }, options: ['back', 'close'] },
    surface: { control: { type: 'select' }, options: ['default', 'container'] },
    rightSlot: { control: false },
    onBack: { control: false },
  },
  args: {
    title: '会话设置',
    leadingNav: 'back',
    surface: 'default',
    onBack: () => {},
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const CloseWithRightSlot: Story = {
  args: {
    title: '选择成员',
    leadingNav: 'close',
    surface: 'container',
    rightSlot: <span className="px-3 text-sm text-[var(--brand-color-6)]">完成</span>,
  },
}