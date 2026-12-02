import type { Meta, StoryObj } from '@storybook/react'
import BsChatRedEnvelopeSendNav from './BsChatRedEnvelopeSendNav'

const meta: Meta<typeof BsChatRedEnvelopeSendNav> = {
  title: '1. Components/Chat/BsChatRedEnvelopeSendNav',
  component: BsChatRedEnvelopeSendNav,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component: '发红包页顶栏：`leadingNav` 决定返回或关闭图标，点击回调宿主 `onCancel`。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    leadingNav: { control: { type: 'select' }, options: ['back', 'close'] },
    onCancel: { control: false },
  },
  args: {
    leadingNav: 'back',
    onCancel: () => {},
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Back: Story = {}

export const Close: Story = {
  args: { leadingNav: 'close' },
}