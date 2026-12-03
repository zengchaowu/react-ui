import type { CwShareSheetTexts } from './types'
import { useCommonText } from '../../i18n/domains/common'

/** 默认文案走 i18n（跟随语言切换），调用方传入 `texts` 时按字段覆盖。 */
export function useDefaultTexts(): CwShareSheetTexts {
  const t = useCommonText()
  return {
    title: t('common.aiChatMessage.shareTo'),
  }
}