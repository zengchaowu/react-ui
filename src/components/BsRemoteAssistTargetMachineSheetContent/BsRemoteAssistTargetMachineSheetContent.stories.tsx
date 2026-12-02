import type { Meta, StoryObj } from '@storybook/react'
import BsRemoteAssistTargetMachineSheetContent from './BsRemoteAssistTargetMachineSheetContent'
import type { ImRemoteAssistPeerMachine } from './types'

const machines: ImRemoteAssistPeerMachine[] = [
  { machineId: 'm-mac', machineLabel: 'MacBook Pro', online: true },
  { machineId: 'm-win', machineLabel: 'Windows 工作站', online: true },
  { machineId: 'm-old', machineLabel: null, online: false },
]

const meta: Meta<typeof BsRemoteAssistTargetMachineSheetContent> = {
  title: '1. Components/Chat/BsRemoteAssistTargetMachineSheetContent',
  component: BsRemoteAssistTargetMachineSheetContent,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          '远程协助目标设备选择：列出对方在线桌面设备（`online: false` 置灰），`machineLabel` 为空时回退 machineId 后四位。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    machines: { control: false },
    onSelect: { control: false },
    onCancel: { control: false },
  },
  args: {
    machines,
    onSelect: () => {},
    onCancel: () => {},
  },
  render: (args) => (
    <div className="w-[24rem] rounded-xl bg-[var(--bg-color-container)] p-3">
      <BsRemoteAssistTargetMachineSheetContent {...args} />
    </div>
  ),
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Empty: Story = {
  args: { machines: [] },
}