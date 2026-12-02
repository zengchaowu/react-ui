import type { Meta, StoryObj } from '@storybook/react'
import PageChatShellEmbedView from './PageChatShellEmbedView'
import type { ChatShellTabConfig } from './PageChatShellEmbedView'

const tabs: ChatShellTabConfig[] = [
  { key: 'chat', label: '聊天', route: '/chat' },
  { key: 'devtools', label: '开发者工具', route: '/devtools' },
]

const meta: Meta<typeof PageChatShellEmbedView> = {
  title: '1. Components/Chat/PageChatShellEmbedView',
  component: PageChatShellEmbedView,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          'Chat 壳层 iframe 嵌入页：按 `tabKey` 在 `tabs` 里查 route 并渲染 iframe；React 无 vue-router，因此 tab 来自 props 或 `location.search`。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    tabs: { control: false },
    tabKey: { control: { type: 'text' } },
  },
  args: {
    tabs,
    tabKey: 'chat',
  },
  render: (args) => (
    <div className="h-[36rem] w-full overflow-hidden">
      <PageChatShellEmbedView {...args} />
    </div>
  ),
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const UnknownTab: Story = {
  args: { tabKey: 'not-exist' },
}