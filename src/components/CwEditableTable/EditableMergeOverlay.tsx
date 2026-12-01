import type { MouseEvent as ReactMouseEvent } from 'react'
import EditableGridCell from './EditableGridCell'
import { editableTableBase } from '@zengchaowu/ui-shared/components/CwEditableTable/styles'
import type { EditableCommitMove, EditableDraftStore, EditableMergePiece } from './types'

export interface EditableMergeOverlayProps {
  pieces: EditableMergePiece[]
  selectedKey?: string
  editingKey?: string
  draft?: string
  /** 草稿订阅源：只有正在编辑的合并格订阅它 */
  draftStore?: EditableDraftStore | null
  typeover?: string | null
  autofocus?: boolean
  readonly?: boolean
  onSelect?: (row: number, col: number) => void
  onEdit?: (row: number, col: number) => void
  onInput?: (value: string) => void
  onCancel?: () => void
  onCommit?: (payload: {
    row: number
    col: number
    value: string
    move: EditableCommitMove
  }) => void
}

function isFieldTarget(event: ReactMouseEvent) {
  const target = event.target
  return target instanceof Element && !!target.closest('input, textarea')
}

export default function EditableMergeOverlay({
  pieces,
  selectedKey = '',
  editingKey = '',
  draft = '',
  draftStore = null,
  typeover = null,
  autofocus = false,
  readonly = false,
  onSelect,
  onEdit,
  onInput,
  onCancel,
  onCommit,
}: EditableMergeOverlayProps) {
  function onPieceClick(event: ReactMouseEvent, piece: EditableMergePiece) {
    if (isFieldTarget(event)) return
    onSelect?.(piece.row, piece.col)
  }

  function onPieceEdit(event: ReactMouseEvent, piece: EditableMergePiece) {
    if (isFieldTarget(event)) return
    onEdit?.(piece.row, piece.col)
  }

  return (
    <div className={editableTableBase.mergeLayer}>
      {pieces.map((piece) => (
        <div
          key={piece.key}
          className={[
            editableTableBase.mergeCell,
            selectedKey === piece.anchorKey ? editableTableBase.mergeSelected : '',
          ]
            .filter(Boolean)
            .join(' ')}
          style={piece.style}
          data-excel-merge={piece.anchorKey}
          data-excel-row={piece.row}
          data-excel-col={piece.col}
          data-excel-br={piece.borderRight ? '' : undefined}
          data-excel-bb={piece.borderBottom ? '' : undefined}
          onClick={(event) => onPieceClick(event, piece)}
          onDoubleClick={(event) => {
            event.stopPropagation()
            onPieceEdit(event, piece)
          }}
        >
          {piece.borderShadow ? (
            <span
              className="cw-excel-merge-border pointer-events-none absolute inset-0"
              data-excel-br={piece.borderRight ? '' : undefined}
              data-excel-bb={piece.borderBottom ? '' : undefined}
              style={{ boxShadow: piece.borderShadow }}
            />
          ) : null}
          {piece.showText ? (
            <EditableGridCell
              surface="merge"
              text={piece.text}
              align={piece.align}
              css={piece.css}
              selected={false}
              readonly={readonly}
              editing={editingKey === piece.anchorKey}
              draft={draft}
              draftStore={draftStore}
              typeover={typeover}
              autofocus={autofocus && editingKey === piece.anchorKey}
              onSelect={() => onSelect?.(piece.row, piece.col)}
              onEdit={() => onEdit?.(piece.row, piece.col)}
              onInput={(value) => onInput?.(value)}
              onCancel={() => onCancel?.()}
              onCommit={(payload) => onCommit?.({ row: piece.row, col: piece.col, ...payload })}
            />
          ) : null}
        </div>
      ))}
    </div>
  )
}
