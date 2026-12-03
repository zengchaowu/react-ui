import { NodeViewWrapper, type NodeViewProps } from '@zengchaowu/ui-shared-rich-text-react'
import CwTooltip from '../../CwTooltip/CwTooltip'
import CwFileIcon from '../../CwFileIcon/CwFileIcon'
import CwIcon from '../../CwIcon/CwIcon'
import CwMessageInputInlineChip from '../chips/CwMessageInputInlineChip'
import {
  FILE_CHIP_INNER_CLASS,
  FILE_CHIP_WRAP_CLASS,
  INLINE_CHIP_EDITOR_TRIGGER_WRAP_CLASS,
} from '../chips/chipStyles'
import {
  basenameFromFilePath,
  FILE_CHIP_CW_FILE_ICON_SIZE,
  FILE_CHIP_PATH_TOOLTIP_SHOW_DELAY,
} from '../../CwChatMessageCell/chatInlineContentClip'
import type { FileRefNodeOptions } from './FileRefNode'
import { useSharedChatText } from '../../../i18n/domains/sharedChat'

/** 文件引用 chip 节点视图（等价 Vue `FileRefChipNodeView`） */
export function FileRefNodeView({
  node,
  extension,
  deleteNode,
  selected,
}: NodeViewProps) {
  const t = useSharedChatText()
  const opts = extension.options as FileRefNodeOptions
  const id = String(node.attrs.id ?? '')
  const path = String(node.attrs.path ?? '')
  const lines = node.attrs.lines as string | undefined
  const attachKey = node.attrs.attachKey as string | undefined
  const isDirectory = node.attrs.isDirectory === true
  const refKind = String(node.attrs.refKind ?? '')
  const refId = String(node.attrs.refId ?? '')
  /** 结构化引用自带字体图标（如项目图标），优先于文件 / 文件夹图标 */
  const icon = String(node.attrs.icon ?? '')
  const label = String(node.attrs.label ?? '').trim() || basenameFromFilePath(path, '')

  function onClose() {
    deleteNode()
    opts.onRemove?.({
      id,
      attachKey: attachKey ? String(attachKey) : undefined,
    })
  }

  const chip = (
    <CwMessageInputInlineChip
      innerClass={FILE_CHIP_INNER_CLASS}
      text={label}
      showLeadingIcon
      showClose
      closeAsIcon
      labelFilenameTruncate
      /** 整颗 chip 已有路径 tooltip，避免文件名截断 tooltip 叠成两层 */
      labelTooltip={false}
      closeAriaLabel={
        opts.removeAriaLabel ?? t('sharedChat.messageInput.fileRefDeleteTitle')
      }
      innerAttrs={{
        'data-file-ref': id,
        'data-file-path': path,
        ...(lines ? { 'data-file-lines': lines } : {}),
        ...(attachKey ? { 'data-attach-key': attachKey } : {}),
        ...(isDirectory ? { 'data-file-dir': '' } : {}),
        ...(refKind ? { 'data-cw-ref-kind': refKind } : {}),
        ...(refId ? { 'data-cw-ref-id': refId } : {}),
        ...(icon ? { 'data-cw-ref-icon': icon } : {}),
      }}
      leadingSlot={
        icon ? (
          <CwIcon
            name={icon}
            prefix="icon"
            size={0.875}
            className="shrink-0 text-[var(--text-color-secondary)]"
          />
        ) : (
          <CwFileIcon
            path={path}
            isDirectory={isDirectory}
            size={FILE_CHIP_CW_FILE_ICON_SIZE}
          />
        )
      }
      onClose={onClose}
    />
  )

  const pathText = path.trim()

  return (
    <NodeViewWrapper
      as="span"
      className={[FILE_CHIP_WRAP_CLASS, selected ? 'ProseMirror-selectednode' : '']
        .filter(Boolean)
        .join(' ')}
      data-cw-file-ref-wrap=""
    >
      {pathText ? (
        <CwTooltip
          content={pathText}
          placement="top"
          showDelay={FILE_CHIP_PATH_TOOLTIP_SHOW_DELAY}
          appearance="inline"
          className={INLINE_CHIP_EDITOR_TRIGGER_WRAP_CLASS}
          triggerSlot={chip}
        />
      ) : (
        chip
      )}
    </NodeViewWrapper>
  )
}

export default FileRefNodeView
