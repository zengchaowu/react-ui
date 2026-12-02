import type { Meta, StoryObj } from '@storybook/react'
import CwChatConversationHistoryFilterFields from './CwChatConversationHistoryFilterFields'

const senderSelectOptions = [
  { label: '张三', value: 'u-zhang' },
  { label: '李四', value: 'u-li' },
  { label: '代码助手', value: 'u-agent-code' },
]

const mentionSelectOptions = [
  { label: '张三', value: 'u-zhang' },
  { label: '李四', value: 'u-li' },
]

const meta: Meta<typeof CwChatConversationHistoryFilterFields> = {
  title: '1. Components/Chat/CwChatConversationHistoryFilterFields',
  component: CwChatConversationHistoryFilterFields,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          '聊天记录筛选字段：发送人 / 被 @ 人 / 时间范围三段筛选，受控值 + 变更回调（等价 Vue 的 `v-model:*` 与 `@reset`）。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    senderSelectOptions: { control: false },
    mentionSelectOptions: { control: false },
    senderIds: { control: false },
    mentionUserIds: { control: false },
    timeStartMs: { control: { type: 'number' } },
    timeEndMs: { control: { type: 'number' } },
    onSenderIdsChange: { control: false },
    onMentionUserIdsChange: { control: false },
    onTimeStartMsChange: { control: false },
    onTimeEndMsChange: { control: false },
    onReset: { control: false },
  },
  args: {
    senderSelectOptions,
    mentionSelectOptions,
    senderIds: [],
    mentionUserIds: [],
    timeStartMs: null,
    timeEndMs: null,
    onSenderIdsChange: () => {},
    onMentionUserIdsChange: () => {},
    onTimeStartMsChange: () => {},
    onTimeEndMsChange: () => {},
    onReset: () => {},
  },
  render: (args) => (
    <div className="w-[26rem] rounded-xl bg-[var(--bg-color-container)] p-4">
      <CwChatConversationHistoryFilterFields {...args} />
    </div>
  ),
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const WithSelection: Story = {
  args: {
    senderIds: ['u-zhang'],
    mentionUserIds: ['u-li'],
    timeStartMs: Date.UTC(2026, 10, 1),
    timeEndMs: Date.UTC(2026, 11, 1),
  },
}