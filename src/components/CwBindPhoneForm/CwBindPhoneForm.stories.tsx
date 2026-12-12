import type { Meta, StoryObj } from '@storybook/react'
import CwBindPhoneForm from './CwBindPhoneForm'

const meta: Meta<typeof CwBindPhoneForm> = {
  title: '1. Components/Account/CwBindPhoneForm',
  component: CwBindPhoneForm,
  parameters: { layout: 'centered' },
  tags: ['autodocs'],
}

export default meta

type Story = StoryObj<typeof CwBindPhoneForm>

/** 空表单：手机号未填时发送按钮禁用 */
export const Default: Story = {
  args: {
    notify: () => {},
    sendSms: async () => ({ success: true }),
    bindPhone: async () => ({ id: 'story-user' }),
  },
}

/** 带初始手机号 */
export const WithInitialPhone: Story = {
  args: {
    initialPhone: '13800138000',
    notify: () => {},
    sendSms: async () => ({ success: true }),
    bindPhone: async () => ({ id: 'story-user' }),
  },
}
