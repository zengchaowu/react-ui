import type { Meta, StoryObj } from '@storybook/react'
import BsElectronAppUpdateFloater from './BsElectronAppUpdateFloater'
import type { ElectronAppUpdateFloaterState } from './types'

const baseState: ElectronAppUpdateFloaterState = {
  phase: 'ready',
  nextVersion: '0.8.0',
  downloadPercent: 100,
  forceStatus: 'optional',
  bannerVisible: true,
  dismissReadyBanner: () => {},
  applyElectronUpdate: () => {},
}

const meta: Meta<typeof BsElectronAppUpdateFloater> = {
  title: '1. Components/Chat/BsElectronAppUpdateFloater',
  component: BsElectronAppUpdateFloater,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          'Electron 更新浮层：`update.phase` 决定文案与按钮（下载中显示进度、ready 显示立即重启、`forceStatus="required"` 时不可关闭）。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    update: { control: false },
  },
  args: { update: baseState },
}

export default meta
type Story = StoryObj<typeof meta>

export const Ready: Story = {}

export const Downloading: Story = {
  args: { update: { ...baseState, phase: 'downloading', downloadPercent: 42 } },
}

export const Required: Story = {
  args: { update: { ...baseState, forceStatus: 'required' } },
}

export const Hidden: Story = {
  args: { update: { ...baseState, bannerVisible: false } },
}