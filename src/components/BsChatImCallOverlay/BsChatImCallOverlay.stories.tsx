import type { Meta, StoryObj } from '@storybook/react'
import { ensureChatKitStoryMocks } from '../../../.storybook/chatKitStoryMocks'
import BsChatImCallOverlay from './BsChatImCallOverlay'

ensureChatKitStoryMocks()

const meta: Meta<typeof BsChatImCallOverlay> = {
  title: '1. Components/Chat/BsChatImCallOverlay',
  component: BsChatImCallOverlay,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          '全屏通话浮层（语音 / 视频、振铃、通话中控制）。无 props：完全由全局通话会话状态驱动，`phase="idle"` 时不渲染任何内容。Story 演示空闲态，真实通话需宿主接入 `configureImCallRuntime` 并注入 socket 与 WebRTC 能力。',
      },
    },
  },
  tags: ['autodocs'],
  render: () => (
    <div className="relative h-[32rem] w-full bg-[var(--bg-color-page)] p-4 text-xs text-[var(--text-color-secondary)]">
      空闲态：浮层不渲染（通话中会以 portal 铺满全屏）
      <BsChatImCallOverlay />
    </div>
  ),
}

export default meta
type Story = StoryObj<typeof meta>

export const Idle: Story = {}