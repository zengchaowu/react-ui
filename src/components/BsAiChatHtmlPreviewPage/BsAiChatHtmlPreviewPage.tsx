import { useRef } from 'react'
import {
  APP_OVERLAY_SAFE_BOTTOM_CLASS,
  APP_OVERLAY_SAFE_TOP_CLASS,
} from '@zengchaowu/ui-shared/constants/appSafeAreaClasses'
import { CwIcon } from '../CwIcon'
import { CW_NAV_BAR_ICON_BUTTON_CLASS, CwNavBar } from '../CwNavBar'
import BsAiChatHtmlPreview, {
  type BsAiChatHtmlPreviewHandle,
} from '../BsAiChatHtmlPreview/BsAiChatHtmlPreview'
import { useAiChatListText } from '../../i18n/domains/aiChatList'

export interface BsAiChatHtmlPreviewPageProps {
  close: () => void
  code: string
}

/** HTML 预览全屏页（窄屏走 CwNarrowStackHost push） */
export function BsAiChatHtmlPreviewPage({ close, code }: BsAiChatHtmlPreviewPageProps) {
  const t = useAiChatListText()
  const title = t('aiChatList.htmlPreview.title')
  const previewRef = useRef<BsAiChatHtmlPreviewHandle | null>(null)

  return (
    <div
      className={[
        'flex h-full min-h-0 w-full flex-col overflow-hidden bg-[var(--bg-color-container)]',
        APP_OVERLAY_SAFE_TOP_CLASS,
        APP_OVERLAY_SAFE_BOTTOM_CLASS,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <CwNavBar
        appearance="full-width"
        bordered={false}
        title={title}
        titleAlign="absolute"
        className="shrink-0"
        innerClass="px-1.5"
        texts={{ ariaLabel: title }}
        leftSlot={
          <button
            type="button"
            className={CW_NAV_BAR_ICON_BUTTON_CLASS}
            aria-label={t('aiChatList.common.back')}
            onClick={close}
          >
            <CwIcon name="common--dir--arrow-left-line" prefix="icon" size={1.25} />
          </button>
        }
        rightSlot={
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              className={CW_NAV_BAR_ICON_BUTTON_CLASS}
              aria-label={t('aiChatList.htmlPreview.rerun')}
              onClick={() => previewRef.current?.rerun()}
            >
              <CwIcon name="common--action--refresh-line" prefix="icon" size={1.25} />
            </button>
            <button
              type="button"
              className={CW_NAV_BAR_ICON_BUTTON_CLASS}
              aria-label={t('aiChatList.htmlPreview.copyCode')}
              onClick={() => previewRef.current?.copyCode()}
            >
              <CwIcon name="common--action--copy-line" prefix="icon" size={1.25} />
            </button>
          </div>
        }
      />
      <div className="min-h-0 min-w-0 flex-1 overflow-hidden">
        <BsAiChatHtmlPreview ref={previewRef} code={code} fill className="h-full" />
      </div>
    </div>
  )
}

export default BsAiChatHtmlPreviewPage