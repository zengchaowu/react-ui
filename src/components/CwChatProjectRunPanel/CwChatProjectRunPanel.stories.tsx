import type { Meta, StoryObj } from '@storybook/react'
import { CwChatProjectRunPanel } from './CwChatProjectRunPanel'
import type { ProjectRunProgressView } from './types'

const progress: ProjectRunProgressView = {
  runId: 'run-demo',
  projectId: 'project-demo',
  goal: '做一个 12 集竖屏短剧 App，先出可联调的最小闭环',
  status: 'waiting_user',
  statusTone: 'warn',
  phase: 'm0-tracking',
  milestone: 'M0 第 2 周交接态',
  actionsUsed: 4,
  actionBudget: 8,
  pointsUsed: 1680,
  pointsBudget: 6000,
  pointsRemaining: 4320,
  lastCheckInAt: '2026-01-01T08:30:00.000Z',
  waitingQuestion: 'M0 之后先做支付还是先做内容管理？',
  updatedAt: '2026-01-01T09:10:00.000Z',
}

const meta: Meta<typeof CwChatProjectRunPanel> = {
  title: '1. Components/Chat/CwChatProjectRunPanel',
  component: CwChatProjectRunPanel,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
}

export default meta
type Story = StoryObj<typeof meta>

export const Basic: Story = {
  args: {
    state: { loading: false, failed: false, progress },
  },
}

/** 会话没有 Run 时的空态 */
export const Empty: Story = {
  args: {
    state: { loading: false, failed: false, progress: null },
  },
}
