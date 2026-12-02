import type { Meta, StoryObj } from '@storybook/react'
import { ensureChatKitStoryMocks } from '../../../.storybook/chatKitStoryMocks'
import BsChatImRemoteAssistOverlay from './BsChatImRemoteAssistOverlay'

ensureChatKitStoryMocks()

const meta: Meta<typeof BsChatImRemoteAssistOverlay> = {
  title: '1. Components/Chat/BsChatImRemoteAssistOverlay',
  component: BsChatImRemoteAssistOverlay,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          '远程协助浮层（共享屏等待选屏 / 共享中、观看方画面与远程控制）。无 props：由全局远程协助会话状态驱动，`phase="idle"` 不渲染。Story 演示空闲态，真实会话需宿主接入信令与屏幕采集能力。',
      },
    },
  },
  tags: ['autodocs'],
  render: () => (
    <div className="relative h-[32rem] w-full bg-[var(--bg-color-page)] p-4 text-xs text-[var(--text-color-secondary)]">
      空闲态：浮层不渲染（协助中会以 portal 铺满全屏）
      <BsChatImRemoteAssistOverlay />
    </div>
  ),
}

export default meta
type Story = StoryObj<typeof meta>

export const Idle: Story = {}