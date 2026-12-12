import type { Meta, StoryObj } from '@storybook/react'
import { CwFloatingIconToggle } from './CwFloatingIconToggle'
import type { CwFloatingIconToggleProps } from './types'

const meta: Meta<typeof CwFloatingIconToggle> = {
  title: '1. Components/Layout/CwFloatingIconToggle',
  component: CwFloatingIconToggle,
  parameters: {
    docs: {
      description: {
        component:
          '圆形浮动图标开关：主按钮表示一个开 / 关状态（active 高亮），可选小号副按钮承载次要动作，角标提示待连接 / 失败。状态与动作由宿主以 state / actions 注入。',
      },
    },
  },
  tags: ['autodocs'],
}

export default meta
type Story = StoryObj<typeof meta>

const HEADPHONE = 'common--media--headphone-line'

export const Basic: Story = {
  args: {
    state: { icon: HEADPHONE, label: '手机当无线耳机', active: false },
    actions: { toggle: () => {} },
  },
}

export const Active: Story = {
  args: {
    state: { icon: HEADPHONE, label: '正在作为耳机', active: true },
    actions: { toggle: () => {} },
  },
}

export const WithSecondary: Story = {
  args: {
    state: {
      icon: HEADPHONE,
      label: '正在作为耳机',
      active: true,
      secondaryIcon: 'common--media--volume-high-line',
      secondaryLabel: '静音',
      secondaryActive: false,
    },
    actions: { toggle: () => {}, secondary: () => {} },
    positionClass: 'static',
  },
}

/** 四种视觉状态：未开启 / 待连接 / 失败 / 不可用 */
export const States: Story = {
  args: {},
  render: (args) => {
    const states: CwFloatingIconToggleProps['state'][] = [
      { icon: HEADPHONE, label: '未开启', active: false },
      { icon: HEADPHONE, label: '待连接', active: true, badge: 'waiting' },
      { icon: HEADPHONE, label: '失败', active: false, badge: 'error' },
      { icon: HEADPHONE, label: '无可用手机', active: false, disabled: true },
    ]
    return (
      <div className="flex items-center gap-8 p-8">
        {states.map((state) => (
          <CwFloatingIconToggle
            key={state.label}
            {...args}
            state={state}
            actions={{ toggle: () => {} }}
            draggable={false}
            positionClass="static"
          />
        ))}
      </div>
    )
  },
}
