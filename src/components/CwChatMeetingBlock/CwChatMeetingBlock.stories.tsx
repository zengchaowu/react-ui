import type { Meta, StoryObj } from '@storybook/react'
import { CwChatMeetingBlock } from './CwChatMeetingBlock'

const meeting = {
  title: '项目会议',
  topic: 'V1 MVP 范围与技术方案',
  status: '已结束',
  statusTone: 'ok',
  participants: [
    { role: '产品经理', name: '项目产品经理' },
    { role: '设计师', name: '项目设计师' },
    { role: '前端开发', name: '项目前端开发' },
  ],
  agenda: ['V1 砍到哪一步', '登录与支付是否进 V1', '接口契约与联调节点'],
  turns: [
    { name: '项目产品经理', digest: 'V1 只保留浏览与下单闭环，会员与分享挪到 V1.1。' },
    { name: '项目设计师', digest: '出 6 张关键页，先给首页与详情页两版方案。' },
  ],
  minutesDocId: 'doc_demo_minutes',
}

const meta: Meta<typeof CwChatMeetingBlock> = {
  title: '1. Components/Chat/CwChatMeetingBlock',
  component: CwChatMeetingBlock,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
}

export default meta
type Story = StoryObj<typeof meta>

export const Basic: Story = {
  args: {
    displayProps: meeting,
    chatMessageId: 'demo-meeting',
    onOpenMinutes: () => undefined,
  },
}

/** 进行中形态：还没有发言结论 */
export const Running: Story = {
  args: {
    displayProps: {
      topic: 'V1 MVP 范围与技术方案',
      status: '进行中',
      statusTone: 'neutral',
      participants: meeting.participants,
      agenda: meeting.agenda,
    },
    chatMessageId: 'demo-meeting-running',
  },
}
