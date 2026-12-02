import type { Meta, StoryObj } from '@storybook/react'
import CwMessageAttachmentGridCell from './CwMessageAttachmentGridCell'

const meta: Meta<typeof CwMessageAttachmentGridCell> = {
  title: '1. Components/Chat/CwMessageAttachmentGridCell',
  component: CwMessageAttachmentGridCell,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          '消息附件九宫格单元：文件名 + 预览 / 下载动作；`isDownloading` 时展示进度（未给 `downloadProgress` 为不定进度）。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    displayName: { control: { type: 'text' } },
    isDownloading: { control: { type: 'boolean' } },
    downloadProgress: { control: { type: 'number', min: 0, max: 100 } },
    onPreview: { control: false },
    onDownload: { control: false },
  },
  args: {
    displayName: '产品需求文档.pdf',
    isDownloading: false,
    downloadProgress: null,
    onPreview: () => {},
    onDownload: () => {},
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Downloading: Story = {
  args: { isDownloading: true, downloadProgress: 42 },
}

export const DownloadingIndeterminate: Story = {
  args: { isDownloading: true, downloadProgress: null },
}