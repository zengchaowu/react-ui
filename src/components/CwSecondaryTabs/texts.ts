import type { CwSecondaryTabsTexts } from './types'
import { useCommonLayoutText } from '../../i18n/domains/commonLayout'

/** 默认文案走 i18n（跟随语言切换），调用方传入 `texts` 时按字段覆盖。 */
export function useDefaultTexts(): CwSecondaryTabsTexts {
  const t = useCommonLayoutText()
  return {
    tablistLabel: t('commonLayout.secondaryTabs.tablistLabel'),
  }
}