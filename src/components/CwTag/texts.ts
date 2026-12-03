import type { CwTagTexts } from './types'
import { useCommonDisplayText } from '../../i18n/domains/commonDisplay'

/** 默认文案走 i18n（跟随语言切换），调用方传入 `texts` 时按字段覆盖。 */
export function useDefaultTexts(): CwTagTexts {
  const t = useCommonDisplayText()
  return {
    closeLabel: t('commonDisplay.tag.closeLabel'),
  }
}