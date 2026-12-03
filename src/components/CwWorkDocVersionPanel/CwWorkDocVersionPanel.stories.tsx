import type { Meta, StoryObj } from '@storybook/react'
import { CwWorkDocVersionPanel } from './CwWorkDocVersionPanel'
import type { CwWorkDocVersionPanelState } from './types'

const emptyState: CwWorkDocVersionPanelState = {
  items: [],
  loading: false,
  busyId: null,
  canRestore: false,
  realtimeCollab: true,
  unsupported: false,
}

const mockState: CwWorkDocVersionPanelState = {
  items: [
    {
      id: 'v3',
      versionNo: 3,
      source: 'publish',
      label: '发布 v1.3.0',
      summary: '12 个图标',
      createdBy: 'u_1',
      displayTime: '2026-11-28 10:24',
    },
    {
      id: 'v2',
      versionNo: 2,
      source: 'ai',
      label: 'AI 整页替换前',
      summary: null,
      createdBy: 'u_1',
      displayTime: '2026-11-28 10:05',
    },
    {
      id: 'v1',
      versionNo: 1,
      source: 'upload',
      label: null,
      summary: '1.2 MB',
      createdBy: 'u_1',
      displayTime: '2026-11-27 18:40',
    },
  ],
  loading: false,
  busyId: null,
  canRestore: true,
  restoreDisabledIds: ['v3'],
  realtimeCollab: true,
  unsupported: false,
}

const meta: Meta<typeof CwWorkDocVersionPanel> = {
  title: '1. Components/Data/CwWorkDocVersionPanel',
  component: CwWorkDocVersionPanel,
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <div className="w-[26rem] max-w-full">
        <Story />
      </div>
    ),
  ],
  args: {
    state: emptyState,
    actions: { onRestore: () => undefined },
  },
}

export default meta
type Story = StoryObj<typeof meta>

/** 实时协同后端的版本列表 */
export const Basic: Story = {
  args: { state: mockState },
}

/** 二进制后端（Word / 图片 / 视频）：文案强调不可变版本链 */
export const BinaryBackend: Story = {
  args: { state: { ...mockState, realtimeCollab: false } },
}

/** 无正文类型（测试文件）：只给一句「不提供版本历史」 */
export const Unsupported: Story = {
  args: { state: { ...emptyState, unsupported: true } },
}

export const Loading: Story = {
  args: { state: { ...emptyState, loading: true } },
}