import type { CwInfiniteScrollTexts } from './types'
import { useCommonDisplayText } from '../../i18n/domains/commonDisplay'

/** 默认文案走 i18n（跟随语言切换），调用方传入 `texts` 时按字段覆盖。 */
export function useDefaultTexts(): CwInfiniteScrollTexts {
  const t = useCommonDisplayText()
  return {
    loading: t('commonDisplay.infiniteScroll.loading'),
    error: t('commonDisplay.infiniteScroll.error'),
    retry: t('commonDisplay.infiniteScroll.retry'),
    noMore: t('commonDisplay.infiniteScroll.noMore'),
  }
}