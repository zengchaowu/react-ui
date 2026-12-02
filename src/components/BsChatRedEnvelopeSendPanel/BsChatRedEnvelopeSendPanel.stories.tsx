import type { Meta, StoryObj } from '@storybook/react'
import { ensureChatKitStoryMocks } from '../../../.storybook/chatKitStoryMocks'
import BsChatRedEnvelopeSendPanel from './BsChatRedEnvelopeSendPanel'

ensureChatKitStoryMocks()

const meta: Meta<typeof BsChatRedEnvelopeSendPanel> = {
  title: '1. Components/Chat/BsChatRedEnvelopeSendPanel',
  component: BsChatRedEnvelopeSendPanel,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          '发红包面板：金额 / 个数（拼手气或普通红包）+ 祝福语，`availableBalance` 展示可用余额，提交走宿主 `submitRequest`。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    layoutHost: { control: { type: 'select' }, options: ['fullscreen', 'dialog'] },
    embedded: { control: { type: 'boolean' } },
    leadingNav: { control: { type: 'select' }, options: ['back', 'close'] },
    memberCount: { control: { type: 'number', min: 1 } },
    availableBalance: { control: { type: 'number' } },
    submitRequest: { control: false },
  },
  args: {
    layoutHost: 'dialog',
    embedded: true,
    leadingNav: 'close',
    memberCount: 8,
    availableBalance: 128.5,
    submitRequest: async () => {},
    onCancel: () => {},
    onSuccess: () => {},
  },
  render: (args) => (
    <div className="h-[34rem] w-[24rem] overflow-hidden rounded-xl bg-[var(--bg-color-container)] shadow">
      <BsChatRedEnvelopeSendPanel {...args} />
    </div>
  ),
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const NoBalance: Story = {
  args: { availableBalance: null },
}