import type { Meta, StoryObj } from '@storybook/react'
import type { WelfareHome } from '@zengchaowu/shared/types/welfare'
import { configureWelfareRuntime } from '../../chatKit/hooks/welfare/welfareRuntime'
import { ensureChatKitStoryMocks } from '../../../.storybook/chatKitStoryMocks'
import PageWelfareView from './PageWelfareView'

ensureChatKitStoryMocks()

const home: WelfareHome = {
  balance: 128,
  today_earned: 6,
  checkin: {
    consecutive_days: 3,
    today_checked_in: false,
    days: [
      { day: 1, points: 1, checked: true, is_today: false },
      { day: 2, points: 2, checked: true, is_today: false },
      { day: 3, points: 3, checked: false, is_today: true },
      { day: 4, points: 4, checked: false, is_today: false },
      { day: 5, points: 5, checked: false, is_today: false },
    ],
  },
  treasure: { can_open: true, next_open_at: null, reward_points: 8, cooldown_sec: 0 },
  ads: { remaining: 2, daily_limit: 5, reward_points: 1 },
  tasks: [
    {
      task_key: 'daily_chat',
      title: '发送 3 条消息',
      description: '在任意会话里发送 3 条消息',
      progress: 1,
      target: 3,
      reward_points: 2,
      status: 'in_progress',
    },
    {
      task_key: 'invite_friend',
      title: '邀请一位好友',
      description: '好友通过你的邀请注册',
      progress: 1,
      target: 1,
      reward_points: 10,
      status: 'claimable',
    },
  ],
}

/** 福利中心接口在站点注入；这里给 mock 首页数据。 */
configureWelfareRuntime({
  api: {
    getHome: async () => home,
    checkin: async () => ({
      id: 1,
      user_id: 'u-me',
      checkin_date: '2026-12-02',
      reward_points: 3,
      consecutive_days: 4,
    }),
    claimTask: async () => ({ reward_points: 2 }),
    issueAdTicket: async () => ({
      ticket_id: 't-1',
      points: 1,
      expires_at: '2026-12-02T23:59:59Z',
      remaining_after_claim: 1,
    }),
    claimAd: async () => ({ reward_points: 1 }),
  },
  showRewardedAd: async () => ({ ok: true }),
  gamesUrl: '/games',
})

const meta: Meta<typeof PageWelfareView> = {
  title: '1. Components/Chat/PageWelfareView',
  component: PageWelfareView,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          '福利中心页：签到 / 任务列表 / 积分 / 激励视频与游戏中心入口；接口与广告能力由站点通过 `configureWelfareRuntime` 注入。Story 使用 mock 首页数据（3 天连签、2 个任务）。',
      },
    },
  },
  tags: ['autodocs'],
  render: () => (
    <div className="h-[40rem] w-[24rem] overflow-auto rounded-xl bg-[var(--bg-color-page)] shadow">
      <PageWelfareView />
    </div>
  ),
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}