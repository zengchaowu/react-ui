import type { CwEditableTextTexts } from './types'
import { useCommonFormText } from '../../i18n/domains/commonForm'

/** 默认文案走 i18n（跟随语言切换），调用方传入 `texts` 时按字段覆盖。 */
export function useDefaultTexts(): CwEditableTextTexts {
  const t = useCommonFormText()
  const placeholder = t('commonForm.shared.inputPlaceholder')
  return {
    edit: t('commonForm.shared.edit'),
    placeholder,
    inputTexts: {
      placeholder,
    },
  }
}