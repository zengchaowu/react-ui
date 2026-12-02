import type { Meta, StoryObj } from '@storybook/react'
import { storybookChatDefaultAvatarSrc } from '@zengchaowu/ui-shared/storybook/chatDefaultAvatar'
import BsChatRedEnvelopeOpenPanel from './BsChatRedEnvelopeOpenPanel'

const meta: Meta<typeof BsChatRedEnvelopeOpenPanel> = {
  title: '1. Components/Chat/BsChatRedEnvelopeOpenPanel',
  component: BsChatRedEnvelopeOpenPanel,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          '拆红包面板：封套 + 「開」按钮，`onClaim` 返回领取金额后回调 `onClaimed`；已领完 / 过期由 `status` 控制展示。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    status: { control: { type: 'text' } },
    amount: { control: { type: 'number' } },
    layoutHost: { control: { type: 'select' }, options: ['fullscreen', 'dialog'] },
    onClaim: { control: false },
  },
  args: {
    senderName: '张三',
    senderAvatar: storybookChatDefaultAvatarSrc,
    senderUserId: 'u-zhang',
    greeting: '恭喜发财，大吉大利',
    status: 'finished',
    amount: 66.66,
    currency: 'CNY',
    packetType: 'luck',
    packetCount: 5,
    claimedCount: 2,
    viewerUserId: 'u-me',
    layoutHost: 'dialog',
    onClaim: async () => 18.88,
    onClose: () => {},
    onViewDetail: () => {},
    onClaimed: () => {},
  },
  render: (args) => (
    <div className="h-[34rem] w-[22rem] overflow-hidden rounded-xl bg-[var(--bg-color-container)] shadow">
      <BsChatRedEnvelopeOpenPanel {...args} />
    </div>
  ),
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}