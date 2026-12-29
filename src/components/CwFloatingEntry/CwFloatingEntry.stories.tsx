import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react'
import CwFloatingEntry from './CwFloatingEntry'
import type { CwFloatingEntryProps } from './types'

const meta: Meta<typeof CwFloatingEntry> = {
  title: '1. Components/Layout/CwFloatingEntry',
  component: CwFloatingEntry,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          '右下角悬浮入口 + 可拖拽 / 缩放 / 全屏的浮窗。不传 open 时由内部状态控制；传 open + onOpenChange 即为受控展开。面板首次打开后才挂载，关闭只隐藏。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    open: { control: { type: 'boolean' }, description: '受控展开状态（配合 onOpenChange）' },
    badgeCount: { control: { type: 'number' }, description: '入口未读角标' },
  },
  args: {
    icon: 'chat--msg--chat-line',
    label: '即时通讯',
  },
}

export default meta
type Story = StoryObj<typeof meta>

function renderEntry(args: CwFloatingEntryProps) {
  return (
    <CwFloatingEntry {...args}>
      <div className="flex min-h-0 flex-1 items-center justify-center p-6 text-sm text-[var(--text-color-secondary)]">
        面板内容在首次打开后挂载，关闭只隐藏
      </div>
    </CwFloatingEntry>
  )
}

export const Basic: Story = {
  render: (args) => renderEntry(args),
}

/** 受控展开：open + onOpenChange；点入口打开、点标题栏关闭都会回写到外层状态 */
function ControlledDemo(args: CwFloatingEntryProps) {
  const [open, setOpen] = useState(Boolean(args.open))
  return (
    <>
      <div className="flex items-center gap-3 p-6">
        <button
          type="button"
          className="rounded-md bg-[var(--brand-color-6)] px-3 py-1.5 text-sm text-[var(--text-color-anti)]"
          onClick={() => setOpen(true)}
        >
          外部打开浮窗
        </button>
        <span className="text-sm text-[var(--text-color-secondary)]">
          open = {String(open)}
        </span>
      </div>
      <CwFloatingEntry {...args} open={open} onOpenChange={setOpen}>
        <div className="flex min-h-0 flex-1 items-center justify-center p-6 text-sm text-[var(--text-color-secondary)]">
          受控打开：浮窗是否展开由外层 open 决定
        </div>
      </CwFloatingEntry>
    </>
  )
}

export const ControlledOpen: Story = {
  args: {
    open: true,
  },
  render: (args) => <ControlledDemo {...args} />,
}
