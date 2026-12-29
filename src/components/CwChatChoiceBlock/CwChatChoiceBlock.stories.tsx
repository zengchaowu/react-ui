import type { Meta, StoryObj } from '@storybook/react'
import { CwChatChoiceBlock } from './CwChatChoiceBlock'

const choice = {
  title: '项目方向确认',
  question: 'M0 契约已通过，**下一步**怎么走？',
  options: [
    { id: 'A', label: '研发资源已到位', description: '由真实团队接手 D6-D10 联调' },
    { id: 'B', label: '暂无研发资源', description: 'M0 冻结为未出关，转 M1 前置设计' },
    { id: 'C', label: '先补外部输入', description: '等剧目内容与支付资质到位' },
  ],
  allowFreeText: true,
}

const meta: Meta<typeof CwChatChoiceBlock> = {
  title: '1. Components/Chat/CwChatChoiceBlock',
  component: CwChatChoiceBlock,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
}

export default meta
type Story = StoryObj<typeof meta>

export const Basic: Story = {
  args: {
    displayProps: choice,
    chatMessageId: 'demo-choice',
    onPick: () => {},
  },
}

/** 多选：勾选后需点确认才发送 */
export const MultiSelect: Story = {
  args: {
    displayProps: { ...choice, multiSelect: true },
    chatMessageId: 'demo-choice-multi',
    onPick: () => {},
  },
}
