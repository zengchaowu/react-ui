import type { Meta, StoryObj } from '@storybook/react'
import { CwChatReportBlock } from './CwChatReportBlock'

const report = {
  phase: 'm0-tracking',
  milestone: 'M0 第 2 周交接态 — 守候 D6 准入复核回填',
  status: '未出关',
  statusTone: 'warn',
  metrics: [
    { id: 'gate', label: '准入关闭', value: '2', total: '12', tone: 'warn' },
    { id: 'c', label: 'C 条件', value: '0', total: '5', tone: 'risk' },
    { id: 'case', label: '联调用例', value: '0', total: '34' },
    { id: 'g', label: 'G 取证', value: '0', total: '4' },
  ],
  sections: [
    { title: '巡检结果', kind: 'text', text: '研发侧未回填 D6 准入复核与 C1/C5，看板无新数据。' },
    {
      title: '待你推动',
      kind: 'list',
      items: ['样例剧真实内容', '商店支付政策结论 + 微信支付商户资质'],
    },
  ],
}

const meta: Meta<typeof CwChatReportBlock> = {
  title: '1. Components/Chat/CwChatReportBlock',
  component: CwChatReportBlock,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
}

export default meta
type Story = StoryObj<typeof meta>

export const Basic: Story = {
  args: {
    displayProps: report,
    chatMessageId: 'demo-report',
  },
}

/** 只有标题与状态时的最小形态 */
export const Minimal: Story = {
  args: {
    displayProps: { status: '进行中', statusTone: 'ok' },
    chatMessageId: 'demo-report-min',
  },
}
