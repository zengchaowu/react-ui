import type { Meta, StoryObj } from '@storybook/react'
import PageDesktopAuthorize from './PageDesktopAuthorize'
import type { DesktopAuthorizePageActions, DesktopAuthorizePageState } from './types'

const meta: Meta<typeof PageDesktopAuthorize> = {
  title: '4. Pages/PageDesktopAuthorize',
  component: PageDesktopAuthorize,
  parameters: { layout: 'fullscreen' },
  tags: ['autodocs'],
}

export default meta

type Story = StoryObj<typeof PageDesktopAuthorize>

const actions: DesktopAuthorizePageActions = {
  allow: () => {},
  deny: () => {},
}

const signedInState: DesktopAuthorizePageState = {
  clientName: '朝夕 AI 桌面端',
  siteHost: 'ai-chat.zengchaowu.com',
  accountLabel: '138****8888',
  signedIn: true,
}

/** 基础 story：已登录，主按钮直接「允许并打开桌面端」 */
export const Basic: Story = {
  args: { state: signedInState, actions },
}

/** 未登录：主按钮改为「登录并授权」 */
export const SignedOut: Story = {
  args: {
    state: { ...signedInState, accountLabel: '', signedIn: false },
    actions,
  },
}

/** 处理中：按钮禁用防重复提交 */
export const Busy: Story = {
  args: { state: { ...signedInState, busy: true }, actions },
}
