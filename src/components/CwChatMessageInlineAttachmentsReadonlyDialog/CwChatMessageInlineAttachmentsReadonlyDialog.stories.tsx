import type { Meta, StoryObj } from '@storybook/react'
import type { ChatInlineAttachmentListItem } from '@zengchaowu/shared/types/im-chat'
import CwChatMessageInlineAttachmentsReadonlyDialog from './CwChatMessageInlineAttachmentsReadonlyDialog'

const items: ChatInlineAttachmentListItem[] = [
  { url: 'https://example.com/spec.pdf', name: '需求说明.pdf', mimeType: 'application/pdf', size: 245760 },
  { url: 'https://example.com/prototype.png', name: '交互稿.png', mimeType: 'image/png', size: 524288 },
]

const meta: Meta<typeof CwChatMessageInlineAttachmentsReadonlyDialog> = {
  title: '1. Components/Chat/CwChatMessageInlineAttachmentsReadonlyDialog',
  component: CwChatMessageInlineAttachmentsReadonlyDialog,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          '消息内联附件只读列表：`items` 为附件清单，`chatMessageId` 用于关联下载进度与完成 Toast。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    items: { control: false },
    chatMessageId: { control: { type: 'text' } },
  },
  args: {
    items,
    chatMessageId: 'm-1',
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const SingleItem: Story = {
  args: { items: items.slice(0, 1) },
}