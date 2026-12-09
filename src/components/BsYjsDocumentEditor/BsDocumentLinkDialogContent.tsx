import { useState } from 'react'
import { CwButton } from '../CwButton'
import { CwInput } from '../CwInput'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'

export interface BsDocumentLinkDialogContentProps {
  initialValue: string
  showRemove: boolean
  onSave: (value: string) => void
  onCancel: () => void
}

export function BsDocumentLinkDialogContent({
  initialValue,
  showRemove,
  onSave,
  onCancel,
}: BsDocumentLinkDialogContentProps) {
  const t = useCommonDocEditorText()
  const [value, setValue] = useState(initialValue)

  return (
    <div>
      <CwInput
        value={value}
        placeholder={t('commonDocEditor.linkUrlPlaceholder')}
        showLabel={false}
        size="small"
        className="w-full"
        onChange={setValue}
      />
      <div className="mt-4 flex items-center justify-end gap-2">
        {showRemove ? (
          <CwButton
            type="danger"
            variant="outline"
            className="mr-auto"
            onClick={() => onSave('')}
          >
            {t('commonDocEditor.linkRemove')}
          </CwButton>
        ) : null}
        <CwButton type="default" variant="outline" onClick={onCancel}>
          {t('commonDocEditor.linkCancel')}
        </CwButton>
        <CwButton
          type="primary"
          data-cw-dialog-confirm="true"
          onClick={() => onSave(value.trim())}
        >
          {t('commonDocEditor.linkSave')}
        </CwButton>
      </div>
    </div>
  )
}

export default BsDocumentLinkDialogContent
