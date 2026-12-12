import type { Meta, StoryObj } from '@storybook/react'
import CwBindWechatPanel from './CwBindWechatPanel'
import type { WechatBindDeps } from '../../hooks/useWechatBindFlow'

const meta: Meta<typeof CwBindWechatPanel> = {
  title: '1. Components/Account/CwBindWechatPanel',
  component: CwBindWechatPanel,
  parameters: { layout: 'centered' },
  tags: ['autodocs'],
}

export default meta

type Story = StoryObj<typeof CwBindWechatPanel>

const deps: WechatBindDeps = {
  createWechatBindQrcode: async () => ({
    mode: 'oa_follow',
    state: 'story-state',
    ticket: 'story-ticket',
    qrcodeUrl:
      'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="220" height="220"><rect width="220" height="220" fill="%23fff"/><text x="110" y="118" font-size="14" text-anchor="middle" fill="%23888">QR</text></svg>',
    expireSeconds: 300,
    hint: '',
  }),
  pollWechatBindStatus: async () => ({ status: 'pending' }),
  startWechatH5Bind: async () => ({ state: 'story-state', authUrl: '#' }),
  currentBindReturnUrl: () => 'https://example.com',
  isWechatInAppBrowser: () => false,
  isZcwNativeApp: () => false,
  bindWechatInNativeApp: async () => {},
  refreshCurrentUser: async () => ({}),
}

/** 扫码绑定：面板内展示二维码 */
export const Default: Story = {
  args: { deps, notify: () => {} },
}

/** 指定二维码尺寸 */
export const SmallSize: Story = {
  args: { deps, notify: () => {}, size: 160, notifyOnExpired: false },
}
