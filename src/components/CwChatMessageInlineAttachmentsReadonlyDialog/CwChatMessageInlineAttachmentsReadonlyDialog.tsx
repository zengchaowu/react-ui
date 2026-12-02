import { useMemo } from 'react'
import type { ChatInlineAttachmentListItem } from '@zengchaowu/shared/types/im-chat'
import { CwGrid } from '../CwGrid'
import CwMessageAttachmentGridCell from '../CwMessageAttachmentGridCell/CwMessageAttachmentGridCell'
import {
  MESSAGE_ATTACHMENT_GRID_COLUMNS,
  MESSAGE_ATTACHMENT_GRID_GUTTER,
  MESSAGE_ATTACHMENT_GRID_ROW_GAP,
} from '@zengchaowu/shared/functions/chat/lib/messageAttachmentGridConfig'
import { chatInlineAttachmentDisplayName } from '@zengchaowu/shared/functions/im/imChatInlineAttachmentDisplay'
import {
  downloadChatInlineAttachment,
  previewChatInlineAttachment,
} from '../../chatKit/lib/chatInlineAttachmentDisplay'
import {
  resolveInlineAttachmentDownloadProgress,
  useInlineAttachmentDownloadRevision,
} from '../../chatKit/lib/download/chatInlineAttachmentDownload'
import type { CwChatMessageInlineAttachmentsReadonlyDialogProps } from './types'

/** 只读附件列表弹窗内容：网格文件格 + 预览 / 下载（含进度） */
export default function CwChatMessageInlineAttachmentsReadonlyDialog({
  items,
  chatMessageId,
}: CwChatMessageInlineAttachmentsReadonlyDialogProps) {
  const messageId = String(chatMessageId ?? '').trim()

  /** 依赖进度版本号重算，避免函数内读 Map 不触发重绘 */
  const downloadRevision = useInlineAttachmentDownloadRevision()

  const cellDownloadStates = useMemo(() => {
    void downloadRevision
    return items.map((_, idx) => {
      if (!messageId) {
        return {
          isDownloading: false,
          downloadProgress: undefined as number | null | undefined,
        }
      }
      const p = resolveInlineAttachmentDownloadProgress(messageId, idx)
      return {
        isDownloading: p?.isDownloading === true,
        downloadProgress: p?.progress,
      }
    })
  }, [items, messageId, downloadRevision])

  function onCellPreview(item: ChatInlineAttachmentListItem, index: number) {
    previewChatInlineAttachment(item, index, items, {
      chatMessageId: messageId,
    })
  }

  function onCellDownload(item: ChatInlineAttachmentListItem, index: number) {
    downloadChatInlineAttachment(item, index, messageId)
  }

  return (
    <div className="flex max-h-[min(70vh, 30rem)] flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
        <CwGrid
          columns={MESSAGE_ATTACHMENT_GRID_COLUMNS}
          gutter={MESSAGE_ATTACHMENT_GRID_GUTTER}
          rowGap={MESSAGE_ATTACHMENT_GRID_ROW_GAP}
          align="top"
          justify="start"
        >
          {items.map((item, idx) => (
            <CwMessageAttachmentGridCell
              key={`${item.url}-${idx}`}
              displayName={chatInlineAttachmentDisplayName(item, idx)}
              isDownloading={cellDownloadStates[idx]?.isDownloading === true}
              downloadProgress={cellDownloadStates[idx]?.downloadProgress}
              onPreview={() => onCellPreview(item, idx)}
              onDownload={() => onCellDownload(item, idx)}
            />
          ))}
        </CwGrid>
      </div>
    </div>
  )
}