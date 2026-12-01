import { useSyncExternalStore } from 'react'
import type { ChangeEvent, FocusEvent, KeyboardEvent } from 'react'
import { editableTableBase } from '@zengchaowu/ui-shared/components/CwEditableTable/styles'
import type { EditableDraftStore } from './types'

export interface EditableFormulaBarProps {
  label: string
  text: string
  readonly: boolean
  editing: boolean
  /** 草稿订阅源：这个输入框自己跟着草稿更新，内核不必因此重渲染 */
  draftStore: EditableDraftStore
  onFocus: (event: FocusEvent<HTMLInputElement>) => void
  onInput: (event: ChangeEvent<HTMLInputElement>) => void
  onKeydown: (event: KeyboardEvent<HTMLInputElement>) => void
  onBlur: (event: FocusEvent<HTMLInputElement>) => void
}

/**
 * 编辑栏单独成组件：它要跟随草稿逐字更新，
 * 放在表格内核里会让每次击键都重画整张表。
 */
export default function EditableFormulaBar({
  label,
  text,
  readonly,
  editing,
  draftStore,
  onFocus,
  onInput,
  onKeydown,
  onBlur,
}: EditableFormulaBarProps) {
  const draft = useSyncExternalStore(draftStore.subscribe, draftStore.get)
  return (
    <div className={editableTableBase.formulaBar}>
      <div className={editableTableBase.nameBox}>{label}</div>
      <span className={editableTableBase.formulaFx}>fx</span>
      <input
        className={editableTableBase.formulaInput}
        readOnly={readonly}
        value={editing ? draft : text}
        onFocus={onFocus}
        onChange={onInput}
        onKeyDown={onKeydown}
        onBlur={onBlur}
      />
    </div>
  )
}
