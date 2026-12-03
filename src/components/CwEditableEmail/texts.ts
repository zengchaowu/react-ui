import type { CwEditableEmailTexts } from './types'
import { useCommonFormText } from '../../i18n/domains/commonForm'

/** 默认文案走 i18n（跟随语言切换），调用方传入 `texts` 时按字段覆盖。 */
export function useDefaultTexts(): CwEditableEmailTexts {
  const t = useCommonFormText()
  const placeholder = t('commonForm.editableEmail.placeholder')
  return {
    edit: t('commonForm.shared.edit'),
    placeholder,
    // CwAutoCompleteEmail -> CwAutoComplete -> CwInput 多层文本配置
    autoCompleteEmailTexts: {
      placeholder,
      // CwAutoComplete 文本配置
      autoCompleteTexts: {
        placeholder,
        clear: t('commonForm.shared.clear'),
      },
    },
  }
}