import type { Ref } from 'react'
import CwPendingComposerAttachments from '../CwPendingComposerAttachments/CwPendingComposerAttachments'
import type {
  CwPendingAttachmentPreviewRequest,
  CwPendingComposerAttachmentsHandle,
} from '../CwPendingComposerAttachments/types'
import type { AttachmentPreviewContextMenuEvent } from '../CwAttachmentPreview/types'

export interface ComposerPendingAttachmentsRowProps {
  attachmentsRef: Ref<CwPendingComposerAttachmentsHandle>
  disabled: boolean
  closeLabel?: string
  onAttachmentPreviewContextMenu?: (payload: AttachmentPreviewContextMenuEvent) => void
  onPreviewOpen: (request: CwPendingAttachmentPreviewRequest) => void
  onChange: (files: File[]) => void
}

/** 待传附件栏：workspace 与默认布局共用同一份挂载参数 */
export function ComposerPendingAttachmentsRow({
  attachmentsRef,
  disabled,
  closeLabel,
  onAttachmentPreviewContextMenu,
  onPreviewOpen,
  onChange,
}: ComposerPendingAttachmentsRowProps) {
  return (
    <CwPendingComposerAttachments
      ref={attachmentsRef}
      disabled={disabled}
      closeLabel={closeLabel}
      onAttachmentPreviewContextMenu={onAttachmentPreviewContextMenu}
      onPreviewOpen={onPreviewOpen}
      onChange={onChange}
    />
  )
}

export default ComposerPendingAttachmentsRow