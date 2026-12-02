import type { Meta, StoryObj } from '@storybook/react'
import { configureChatKitApiFetch } from '@zengchaowu/shared/functions/chat/api/chatApiFetchRuntimeConfig'
import BsChatWalletPayPasswordSetupStackPane from './BsChatWalletPayPasswordSetupStackPane'

/**
 * 该面板通过 `useWalletApi` 组装 `submitPassword`，而 `apis/wallet` 依赖 app 入口注入的
 * `doFetch`。Storybook 没有 app 入口，这里注入一个 mock，避免渲染期抛「缺少 doFetch 注入」。
 * 只有输入满 6 位才会真正发请求，story 中不会触发。
 */
configureChatKitApiFetch({
  doFetch: async () => ({ ok: true }),
  doFetchFormData: async () => ({ ok: true }),
})

const meta: Meta<typeof BsChatWalletPayPasswordSetupStackPane> = {
  title: '1. Components/Chat/BsChatWalletPayPasswordSetupStackPane',
  component: BsChatWalletPayPasswordSetupStackPane,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          '钱包支付口令设置面板：两次输入一致性校验，完成回调 `onComplete(password)`；网络提交由宿主负责。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    onCancel: { control: false },
    onComplete: { control: false },
  },
  args: {
    onCancel: () => {},
    onComplete: () => {},
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}