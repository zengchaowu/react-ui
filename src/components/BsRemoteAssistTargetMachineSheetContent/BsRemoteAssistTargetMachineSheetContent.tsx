import { CwIcon } from '../CwIcon'
import type { BsRemoteAssistTargetMachineSheetContentProps } from './types'
import { useChatImText } from '../../i18n/domains/chatIm'

const OPTION_CLASS = [
  'flex w-full min-h-[3.375rem] items-center gap-3 px-4',
  '[font-size:var(--font-size-body-md)] text-[var(--text-color-primary)]',
  'bg-[var(--bg-color-container)] transition-colors active:bg-[var(--bg-color-component-hover)]',
].join(' ')

/** 远程协助目标设备选择弹层内容：选择对方要共享屏幕的桌面设备 */
export default function BsRemoteAssistTargetMachineSheetContent({
  machines,
  onSelect,
  onCancel,
}: BsRemoteAssistTargetMachineSheetContentProps) {
  const t = useChatImText()

  return (
    <div className="box-border w-full px-2 pb-2 pt-1">
      <p className="mx-2 mb-2 text-center text-xs text-[var(--text-color-placeholder)]">
        {t('chatIm.remoteAssist.selectMachine')}
      </p>
      <div className="overflow-hidden rounded-xl bg-[var(--bg-color-container)]">
        {machines.map((machine, index) => (
          <button
            key={machine.machineId}
            type="button"
            className={[
              OPTION_CLASS,
              index < machines.length - 1
                ? 'hairline-border-b border-[var(--border-color)]'
                : '',
            ]
              .filter(Boolean)
              .join(' ')}
            onClick={() => onSelect(machine.machineId)}
          >
            <CwIcon
              name="common--window--win"
              prefix="icon"
              size={1.25}
              className="shrink-0 text-[var(--brand-color-6)]"
            />
            <span className="min-w-0 flex-1 truncate text-left">
              {machine.machineLabel?.trim() || t('chatIm.remoteAssist.desktopDevice')}
            </span>
            {machine.online ? (
              <span className="shrink-0 text-xs text-[var(--success-color-6)]">
                {t('chatIm.common.online')}
              </span>
            ) : null}
          </button>
        ))}
      </div>
      <div className="mt-2 overflow-hidden rounded-xl bg-[var(--bg-color-container)]">
        <button
          type="button"
          className={`${OPTION_CLASS} justify-center font-medium`}
          onClick={() => onCancel()}
        >
          {t('chatIm.common.cancel')}
        </button>
      </div>
    </div>
  )
}