import type { Meta, StoryObj } from '@storybook/react'
import { storybookChatDefaultAvatarSrc } from '@zengchaowu/ui-shared/storybook/chatDefaultAvatar'
import BsChatRedEnvelopeClaimList from './BsChatRedEnvelopeClaimList'
import type { RedEnvelopeClaimRow } from './types'

const rows: RedEnvelopeClaimRow[] = [
  {
    userId: 'u-zhang',
    name: '张三',
    avatar: storybookChatDefaultAvatarSrc,
    amount: 18.88,
    claimedAtLabel: '12:30',
    isBestLuck: true,
  },
  {
    userId: 'u-li',
    name: '李四',
    avatar: storybookChatDefaultAvatarSrc,
    amount: 6.66,
    claimedAtLabel: '12:31',
  },
  {
    userId: 'u-me',
    name: '我',
    avatar: storybookChatDefaultAvatarSrc,
    amount: 4.2,
    claimedAtLabel: '12:32',
    isSenderRow: true,
  },
]

const meta: Meta<typeof BsChatRedEnvelopeClaimList> = {
  title: '1. Components/Chat/BsChatRedEnvelopeClaimList',
  component: BsChatRedEnvelopeClaimList,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component: '红包领取记录列表：按行展示领取人、金额与领取时间，`isBestLuck` 标记手气最佳。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    rows: { control: false },
    loading: { control: { type: 'boolean' } },
  },
  args: {
    rows,
    loading: false,
  },
  render: (args) => (
    <div className="w-[24rem] rounded-xl bg-[var(--bg-color-container)] p-3">
      <BsChatRedEnvelopeClaimList {...args} />
    </div>
  ),
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Loading: Story = {
  args: { loading: true },
}

export const Empty: Story = {
  args: { rows: [] },
}