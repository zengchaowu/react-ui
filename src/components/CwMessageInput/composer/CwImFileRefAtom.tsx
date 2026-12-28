/**
 * 输入框内的文件 / 目录 / 结构化引用 chip。
 *
 * wire 属性沿用 `data-cw-file` / `data-file-path` / `data-label` 等既有约定，
 * 删除时只改文档模型，DOM 由渲染层跟随更新。
 */
import { useMemo } from 'react'
import type { DocNodeViewProps } from '@zengchaowu/ui-shared/components/BsDocumentEditor/plugins'
import CwFileIcon from '../../CwFileIcon/CwFileIcon'
import CwIcon from '../../CwIcon/CwIcon'
import CwTooltip from '../../CwTooltip/CwTooltip'
import CwMessageInputInlineChip from '../chips/CwMessageInputInlineChip'
import {
  FILE_CHIP_INNER_CLASS,
  FILE_CHIP_WRAP_CLASS,
  INLINE_CHIP_EDITOR_TRIGGER_WRAP_CLASS,
} from '../chips/chipStyles'
import {
  FILE_CHIP_CW_FILE_ICON_SIZE,
  FILE_CHIP_PATH_TOOLTIP_SHOW_DELAY,
} from '../../CwChatMessageCell/chatInlineContentClip'
import { useCwImComposerAtomContext } from './context'

export function CwImFileRefAtom({ node, path, atomStart }: DocNodeViewProps) {
  const ctx = useCwImComposerAtomContext()

  const id = String(node.attrs?.id ?? '')
  const filePath = String(node.attrs?.path ?? '')
  const lines = String(node.attrs?.lines ?? '').trim()
  const isDirectory = node.attrs?.isDirectory === true
  const refKind = String(node.attrs?.refKind ?? '')
  const refId = String(node.attrs?.refId ?? '')
  const icon = String(node.attrs?.icon ?? '')
  const label = useMemo(() => {
    const fromAttr = String(node.attrs?.label ?? '').trim()
    if (fromAttr) return fromAttr
    return filePath.split(/[/\\]/).pop() ?? filePath
  }, [filePath, node.attrs?.label])

  const innerAttrs = {
    'data-file-ref': id,
    'data-file-path': filePath,
    ...(lines ? { 'data-file-lines': lines } : {}),
    ...(isDirectory ? { 'data-file-dir': '' } : {}),
    ...(refKind ? { 'data-cw-ref-kind': refKind } : {}),
    ...(refId ? { 'data-cw-ref-id': refId } : {}),
    ...(icon ? { 'data-cw-ref-icon': icon } : {}),
  }

  /** 删除只改模型：选中该 atom 所在的一个字符位置 */
  function removeAtom() {
    if (!ctx) return
    const start = atomStart ?? 0
    ctx.controller.execute({
      type: 'deleteRange',
      selection: {
        anchor: { path: [...path], offset: start },
        head: { path: [...path], offset: start + 1 },
      },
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
      labelTooltip={false}
      closeAriaLabel={ctx?.removeAriaLabel ?? ''}
      innerAttrs={innerAttrs}
      onClose={removeAtom}
      leadingSlot={
        icon ? (
          <CwIcon
            name={icon}
            prefix="icon"
            size={0.875}
            className="shrink-0 text-[var(--text-color-secondary)]"
          />
        ) : (
          <CwFileIcon path={filePath} isDirectory={isDirectory} size={FILE_CHIP_CW_FILE_ICON_SIZE} />
        )
      }
    />
  )

  return (
    <span className={FILE_CHIP_WRAP_CLASS} data-cw-file-ref-wrap="">
      {filePath.trim() ? (
        <CwTooltip
          content={filePath}
          placement="top"
          showDelay={FILE_CHIP_PATH_TOOLTIP_SHOW_DELAY}
          appearance="inline"
          className={INLINE_CHIP_EDITOR_TRIGGER_WRAP_CLASS}
          triggerSlot={chip}
        />
      ) : (
        chip
      )}
    </span>
  )
}

export default CwImFileRefAtom
