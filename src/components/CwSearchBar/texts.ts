import type { CwSearchBarTexts } from './types'
import { useCommonFormText } from '../../i18n/domains/commonForm'

/** 默认文案走 i18n（跟随语言切换），调用方传入 `texts` 时按字段覆盖。 */
export function useDefaultTexts(): CwSearchBarTexts {
  const t = useCommonFormText()
  return {
    placeholder: t('commonForm.searchBar.placeholder'),
    buttonText: t('commonForm.searchBar.buttonText'),
  }
}