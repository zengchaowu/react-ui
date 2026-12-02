import type { Meta, StoryObj } from '@storybook/react'
import type { ContactIndexBarLetter } from '@zengchaowu/shared/functions/im/imContactIndexLetter'
import BsContactsViewIndexBar from './BsContactsViewIndexBar'

const activeLetters = new Set<ContactIndexBarLetter>(['A', 'B', 'C', 'D'])

const meta: Meta<typeof BsContactsViewIndexBar> = {
  title: '1. Components/Chat/BsContactsViewIndexBar',
  component: BsContactsViewIndexBar,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          '通讯录字母索引条：`activeLetters` 决定哪些字母可点，`activeLetter` 高亮当前分组；`density="compact"` 用于添加成员等窄侧栏。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    activeLetters: { control: false },
    activeLetter: {
      control: { type: 'select' },
      options: ['A', 'B', 'C', 'D', null],
    },
    density: { control: { type: 'select' }, options: ['default', 'compact'] },
    onSelect: { control: false },
  },
  args: {
    activeLetters,
    activeLetter: 'A',
    density: 'default',
    onSelect: () => {},
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Compact: Story = {
  args: { density: 'compact', activeLetter: null },
}