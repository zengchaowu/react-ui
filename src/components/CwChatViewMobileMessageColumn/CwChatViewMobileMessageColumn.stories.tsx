import type { Meta, StoryObj } from '@storybook/react'
import type { ChatConversation } from '@zengchaowu/shared/types/im-chat'
import { imChatClass } from '@zengchaowu/ui-shared/constants/chat/chatViewImLayoutClassnames'
import {
  configureChatComposerVoiceInput,
  createDefaultChatComposerVoiceInput,
} from '../../chatKit/hooks/chatView/chatComposerVoiceInputRuntime'
import CwChatViewMobileMessageColumn from './CwChatViewMobileMessageColumn'

/**
 * 窄屏消息列的 model hook 会调用库内语音输入实现，该实现由站点在启动时注入。
 * Storybook 没有 app 入口，这里注入库内默认实现，避免渲染期抛「未注入语音输入」。
 */
configureChatComposerVoiceInput(createDefaultChatComposerVoiceInput())

const conversation: ChatConversation = {
  id: 'c1',
  name: '设计评审群',
  memberCount: 8,
  isOnline: true,
}

const meta: Meta<typeof CwChatViewMobileMessageColumn> = {
  title: '1. Components/Chat/CwChatViewMobileMessageColumn',
  component: CwChatViewMobileMessageColumn,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          '窄屏消息列：顶栏（返回 / 多选）+ 消息列表 + 输入区，组合 `CwChatMessageListArea` 与 `CwChatMessageComposerArea`；宽度判定与返回行为由宿主注入。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    currentConversation: { control: false },
    displayMessages: { control: false },
    loading: { control: { type: 'boolean' } },
    isMessageInputDisabled: { control: { type: 'boolean' } },
    iconChevronLeft: { control: { type: 'text' } },
    onMobileBack: { control: false },
  },
  args: {
    currentConversation: conversation,
    displayMessages: [],
    loading: false,
    iconChevronLeft: 'common--dir--arrow-left-line',
    chatHeaderClass: imChatClass.chatHeader,
    chatMessagesClass: imChatClass.chatMessages,
    chatMessagesContentClass: imChatClass.chatMessagesContent,
    chatAreaClass: imChatClass.chatArea,
    mediaBubbleMaxSide: 280,
    isMessageInputDisabled: false,
    messageInputMentionItems: [],
    activeAiStreamRunId: null,
    onMobileBack: () => {},
    onScroll: () => {},
    onLoadOlder: () => {},
    onSubmit: () => {},
    onToolbarTap: () => {},
    onToolbarFilesPicked: () => {},
    onStickerPick: () => {},
    onExpressionPanelOpen: () => {},
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Loading: Story = {
  args: { loading: true },
}

export const SelectionMode: Story = {
  args: { enableMessageMultiSelect: true },
}