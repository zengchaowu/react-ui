import CwCheckbox from '../CwCheckbox/CwCheckbox'
import CwRichText from '../CwRichText/CwRichText'
import type { CwRichTextNode } from '@zengchaowu/ui-shared/components/CwRichText/types'
import type { CwLoginDialogTexts } from './types'

export interface CwLoginDialogAgreementFieldProps {
  texts: CwLoginDialogTexts
  dsl: CwRichTextNode[]
  value: boolean
  onChange: (value: boolean) => void
  onLinkClick: (href: string, event: MouseEvent | KeyboardEvent) => void
}

/** 协议勾选行：入口页电话栏目与扫码遮罩共用同一份渲染 */
export default function CwLoginDialogAgreementField({
  texts,
  dsl,
  value,
  onChange,
  onLinkClick,
}: CwLoginDialogAgreementFieldProps) {
  return (
    <CwCheckbox
      value={value}
      texts={texts.checkboxTexts}
      onChange={(next) => onChange(next === true)}
    >
      {(scope) => (
        <CwRichText
          dsl={dsl}
          appearance="agreement"
          disabled={scope.disabled}
          size="medium"
          texts={texts.richTextTexts}
          onLinkClick={onLinkClick}
        />
      )}
    </CwCheckbox>
  )
}