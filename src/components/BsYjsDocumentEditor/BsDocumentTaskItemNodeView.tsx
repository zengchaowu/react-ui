import {
  NodeViewContent,
  NodeViewWrapper,
  type NodeViewProps,
} from '@zengchaowu/ui-shared-rich-text-react'
import { CwCheckbox } from '../CwCheckbox'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'
import { useBsDocumentEditable } from './useBsDocumentEditable'

export function BsDocumentTaskItemNodeView({
  node,
  editor,
  updateAttributes,
}: NodeViewProps) {
  const t = useCommonDocEditorText()
  const editable = useBsDocumentEditable(editor)
  const checked = node.attrs.checked === true

  function onChecked(value: boolean | 'indeterminate') {
    if (typeof value === 'boolean') updateAttributes({ checked: value })
  }

  return (
    <NodeViewWrapper as="li" data-type="taskItem" data-checked={checked}>
      <div
        className="flex h-[1.75em] shrink-0 items-center justify-center leading-none"
        contentEditable={false}
        data-cw-task-checkbox
        onPointerDown={(event) => event.stopPropagation()}
        onMouseDown={(event) => event.stopPropagation()}
        onKeyDown={(event) => event.stopPropagation()}
      >
        <CwCheckbox
          value={checked}
          readonly={!editable}
          size="small"
          className="h-3.5 w-3.5 shrink-0"
          ariaLabel={t('commonDocEditor.taskCheckbox')}
          onChange={onChecked}
        />
      </div>
      <NodeViewContent as="div" className="min-w-0 flex-1" data-cw-task-content />
    </NodeViewWrapper>
  )
}

export default BsDocumentTaskItemNodeView
