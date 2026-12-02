import type { Meta, StoryObj } from '@storybook/react'
import CwChatMobileSubPage from './CwChatMobileSubPage'

const meta: Meta<typeof CwChatMobileSubPage> = {
  title: '1. Components/Chat/CwChatMobileSubPage',
  component: CwChatMobileSubPage,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          '窄屏二级页骨架：`CwChatMobileNavBar` 顶栏 + 可滚动内容区；`pageClass` 可覆盖默认二级页灰底。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    title: { control: { type: 'text' } },
    leadingNav: { control: { type: 'select' }, options: ['back', 'close'] },
    pageClass: { control: { type: 'text' } },
    rightSlot: { control: false },
    onBack: { control: false },
  },
  args: {
    title: '会话设置',
    leadingNav: 'back',
    onBack: () => {},
    children: (
      <div className="flex h-full flex-col gap-2 p-4 text-sm text-[var(--text-color-secondary)]">
        <div className="rounded-lg bg-[var(--bg-color-container)] p-3">页面内容区（scroll）</div>
        <div className="rounded-lg bg-[var(--bg-color-container)] p-3">更多设置项…</div>
      </div>
    ),
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}