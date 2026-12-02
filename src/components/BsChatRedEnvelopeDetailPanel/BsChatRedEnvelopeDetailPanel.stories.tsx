import type { Meta, StoryObj } from '@storybook/react'
import { storybookChatDefaultAvatarSrc } from '@zengchaowu/ui-shared/storybook/chatDefaultAvatar'
import BsChatRedEnvelopeDetailPanel from './BsChatRedEnvelopeDetailPanel'

const meta: Meta<typeof BsChatRedEnvelopeDetailPanel> = {
  title: '1. Components/Chat/BsChatRedEnvelopeDetailPanel',
  component: BsChatRedEnvelopeDetailPanel,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          '红包详情面板：金额 / 祝福语 / 领取记录；`layoutHost` 区分弹层与全屏（Stack）宿主，`embedded` 用于外层已提供顶栏时隐藏内部 nav。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    senderName: { control: { type: 'text' } },
    totalAmount: { control: { type: 'number' } },
    status: { control: { type: 'text' } },
    layoutHost: { control: { type: 'select' }, options: ['fullscreen', 'dialog'] },
    embedded: { control: { type: 'boolean' } },
    claimsLoading: { control: { type: 'boolean' } },
    onBack: { control: false },
  },
  args: {
    senderName: '张三',
    senderAvatar: storybookChatDefaultAvatarSrc,
    greeting: '恭喜发财，大吉大利',
    totalAmount: 66.66,
    currency: 'CNY',
    packetType: 'luck',
    packetCount: 5,
    claimedCount: 3,
    status: 'finished',
    isViewerSender: true,
    viewerUserId: 'u-me',
    layoutHost: 'dialog',
    embedded: false,
    onBack: () => {},
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Dialog: Story = {}

export const FullscreenSender: Story = {
  args: { layoutHost: 'fullscreen', embedded: true },
}

export const LoadingClaims: Story = {
  args: { claimsLoading: true },
}