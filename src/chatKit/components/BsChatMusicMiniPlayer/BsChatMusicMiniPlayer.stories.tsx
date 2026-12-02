import type { Meta, StoryObj } from '@storybook/react'
import BsChatMusicMiniPlayer from './BsChatMusicMiniPlayer'
import type {
  BsChatMusicMiniPlayerViewActions,
  BsChatMusicMiniPlayerViewState,
} from './types'

const noopActions: BsChatMusicMiniPlayerViewActions = {
  open: () => {},
  toggle: () => {},
  previous: () => {},
  next: () => {},
  close: () => {},
}

const baseState: BsChatMusicMiniPlayerViewState = {
  visible: true,
  title: '夜航星',
  artist: '不才',
  coverUrl: '',
  playing: true,
  duration: 245,
  position: 42,
  syncedAt: Date.now(),
}

const meta: Meta<typeof BsChatMusicMiniPlayer> = {
  title: '1. Components/Chat/BsChatMusicMiniPlayer',
  component: BsChatMusicMiniPlayer,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          '音乐迷你播放条：纯视图层，`state` 描述播放状态（含 `syncedAt` 供组件插值进度），`actions` 由宿主注入播放控制。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    state: { control: false },
    actions: { control: false },
  },
  args: {
    state: baseState,
    actions: noopActions,
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Playing: Story = {}

export const Paused: Story = {
  args: {
    state: { ...baseState, playing: false },
  },
}

export const Hidden: Story = {
  args: {
    state: { ...baseState, visible: false },
  },
}