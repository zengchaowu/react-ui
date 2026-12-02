import { CwIcon } from '../CwIcon'
import type { BsRemoteAssistTypeSheetContentProps } from './types'
import { useChatImText } from '../../i18n/domains/chatIm'

const OPTION_CLASS = [
  'flex w-full min-h-[3.375rem] items-center justify-center gap-2',
  '[font-size:var(--font-size-body-md)] text-[var(--text-color-primary)]',
  'bg-[var(--bg-color-container)] transition-colors active:bg-[var(--bg-color-component-hover)]',
].join(' ')

/** 远程协助类型选择弹层内容：请求协助 / 协助对方 */
export default function BsRemoteAssistTypeSheetContent({
  onSelect,
  onCancel,
}: BsRemoteAssistTypeSheetContentProps) {
  const t = useChatImText()

  return (
    <div className="box-border w-full px-2 pb-2 pt-1">
      <div className="overflow-hidden rounded-xl bg-[var(--bg-color-container)]">
        <button
          type="button"
          className={`${OPTION_CLASS} hairline-border-b border-[var(--border-color)]`}
          onClick={() => onSelect('self')}
        >
          <CwIcon
            name="common--window--win"
            prefix="icon"
            size={1.25}
            className="text-[var(--brand-color-6)]"
          />
          <span>{t('chatIm.remoteAssist.requestAssist')}</span>
        </button>
        <button type="button" className={OPTION_CLASS} onClick={() => onSelect('peer')}>
          <CwIcon
            name="common--window--win"
            prefix="icon"
            size={1.25}
            className="text-[var(--text-color-secondary)]"
          />
          <span>{t('chatIm.remoteAssist.assistPeer')}</span>
        </button>
      </div>
      <p className="mx-2 mt-2 text-center text-xs text-[var(--text-color-placeholder)]">
        {t('chatIm.remoteAssist.typeHint')}
      </p>
      <div className="mt-2 overflow-hidden rounded-xl bg-[var(--bg-color-container)]">
        <button
          type="button"
          className={`${OPTION_CLASS} font-medium`}
          onClick={() => onCancel()}
        >
          {t('chatIm.common.cancel')}
        </button>
      </div>
    </div>
  )
}