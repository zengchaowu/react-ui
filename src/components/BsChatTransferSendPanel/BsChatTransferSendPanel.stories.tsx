import type { Meta, StoryObj } from '@storybook/react'
import { storybookChatDefaultAvatarSrc } from '@zengchaowu/ui-shared/storybook/chatDefaultAvatar'
import { ensureChatKitStoryMocks } from '../../../.storybook/chatKitStoryMocks'
import BsChatTransferSendPanel from './BsChatTransferSendPanel'

ensureChatKitStoryMocks()

const meta: Meta<typeof BsChatTransferSendPanel> = {
  title: '1. Components/Chat/BsChatTransferSendPanel',
  component: BsChatTransferSendPanel,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component: '转账面板：收款人资料 + 金额 + 转账说明，提交走宿主 `submitRequest`（含支付口令校验）。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    layoutHost: { control: { type: 'select' }, options: ['fullscreen', 'dialog'] },
    embedded: { control: { type: 'boolean' } },
    availableBalance: { control: { type: 'number' } },
    submitRequest: { control: false },
  },
  args: {
    layoutHost: 'dialog',
    embedded: true,
    leadingNav: 'close',
    receiver: { userId: 'u-zhang', name: '张三', avatar: storybookChatDefaultAvatarSrc },
    availableBalance: 520,
    submitRequest: async () => {},
    onCancel: () => {},
    onSuccess: () => {},
  },
  render: (args) => (
    <div className="h-[34rem] w-[24rem] overflow-hidden rounded-xl bg-[var(--bg-color-container)] shadow">
      <BsChatTransferSendPanel {...args} />
    </div>
  ),
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}