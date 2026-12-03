import type { CwCascaderSheetTexts } from './types'
import { useCommonFormText } from '../../i18n/domains/commonForm'

/** 默认文案走 i18n（跟随语言切换），调用方传入 `texts` 时按字段覆盖。 */
export function useDefaultTexts(): CwCascaderSheetTexts {
  const t = useCommonFormText()
  return {
    title: t('commonForm.shared.select'),
    empty: t('commonForm.shared.empty'),
  }
}