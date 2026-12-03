import type { CwAutoCompleteTexts } from './types'
import { useCommonFormText } from '../../i18n/domains/commonForm'

/** 默认文案走 i18n（跟随语言切换），调用方传入 `texts` 时按字段覆盖。 */
export function useDefaultTexts(): CwAutoCompleteTexts {
  const t = useCommonFormText()
  return {
    placeholder: t('commonForm.autoComplete.placeholder'),
    clear: t('commonForm.shared.clear'),
    inputTexts: {},
  }
}