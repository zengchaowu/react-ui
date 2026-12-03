import type { CwSplitTexts } from '@zengchaowu/ui-shared/components/CwSplit/types'
import { useCommonLayoutText } from '../../i18n/domains/commonLayout'

/** 默认文案走 i18n（跟随语言切换），调用方传入 `texts` 时按字段覆盖。 */
export function useDefaultTexts(): CwSplitTexts {
  const t = useCommonLayoutText()
  return {
    dividerLabel: t('commonLayout.split.dividerLabel'),
  }
}