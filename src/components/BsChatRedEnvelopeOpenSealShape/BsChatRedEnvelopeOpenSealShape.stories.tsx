import type { Meta, StoryObj } from '@storybook/react'
import BsChatRedEnvelopeOpenSealShape from './BsChatRedEnvelopeOpenSealShape'

const meta: Meta<typeof BsChatRedEnvelopeOpenSealShape> = {
  title: '1. Components/Chat/BsChatRedEnvelopeOpenSealShape',
  component: BsChatRedEnvelopeOpenSealShape,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          '拆红包弹层的 SVG 封套形状（320×480，`preserveAspectRatio="none"` 随容器拉伸）；无 props，颜色由外层 CSS 变量控制。',
      },
    },
  },
  tags: ['autodocs'],
  render: () => (
    <div className="h-[480px] w-[320px] overflow-hidden rounded-xl">
      <BsChatRedEnvelopeOpenSealShape />
    </div>
  ),
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}