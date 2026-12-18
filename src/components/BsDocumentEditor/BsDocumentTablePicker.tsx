import { useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { CwPopup } from '../CwPopup/CwPopup'
import type { CwPopupInstance } from '../CwPopup'
import type {
  PopupPluginFunction,
  VirtualElement,
} from '@zengchaowu/ui-shared/components/CwPopup/types/state'
import { createDimensions } from '@zengchaowu/ui-shared/components/CwPopup/plugins/dimensions'
import { createFlip } from '@zengchaowu/ui-shared/components/CwPopup/plugins/flip'
import { createPosition } from '@zengchaowu/ui-shared/components/CwPopup/plugins/position'
import { createOffset } from '@zengchaowu/ui-shared/components/CwPopup/plugins/offset'
import { createPreventOverflow } from '@zengchaowu/ui-shared/components/CwPopup/plugins/prevent-overflow'
import { CW_GLASS_FROSTED_MENU_CHROME_CLASS } from '@zengchaowu/ui-shared/components/CwContextMenu/styles'
import {
  WORK_DOC_TABLE_PICKER_INITIAL_HOVER,
  WORK_DOC_TABLE_PICKER_SIZES,
  isWorkDocTablePickerCellActive,
} from '@zengchaowu/shared/functions/work/workDocTablePicker'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'

/** 与钉钉文档一致：10 × 10 网格，点击即按当前悬停行列插入 */
const SIZES = WORK_DOC_TABLE_PICKER_SIZES

const plugins: PopupPluginFunction[] = [
  createDimensions(),
  createFlip({ padding: 8 }),
  createPosition(),
  createOffset({ offset: 4 }),
  createPreventOverflow({ padding: 8 }),
]

const POPUP_CLASS = `${CW_GLASS_FROSTED_MENU_CHROME_CLASS} p-2 ![box-shadow:var(--shadow-2)]`

export interface BsDocumentTablePickerProps {
  modelValue?: boolean
  virtualReference?: VirtualElement
  trigger?: 'manual' | 'hover'
  triggerSlot?: ReactNode
  onChange?: (value: boolean) => void
  onSelect: (rows: number, cols: number) => void
}

/** 插入表格的行列选择弹窗：悬停预览行列数，点击按该尺寸插入 */
export function BsDocumentTablePicker({
  modelValue,
  virtualReference,
  trigger = 'manual',
  triggerSlot,
  onChange,
  onSelect,
}: BsDocumentTablePickerProps) {
  const t = useCommonDocEditorText()
  const popupRef = useRef<CwPopupInstance | null>(null)
  const [hover, setHover] = useState({ ...WORK_DOC_TABLE_PICKER_INITIAL_HOVER })

  function onVisibleChange(open: boolean) {
    if (open) setHover({ ...WORK_DOC_TABLE_PICKER_INITIAL_HOVER })
    onChange?.(open)
  }

  function onPick(row: number, col: number) {
    popupRef.current?.hide()
    onSelect(row, col)
  }

  return (
    <CwPopup
      ref={popupRef}
      modelValue={modelValue}
      virtualReference={virtualReference}
      placement="right-start"
      trigger={trigger}
      triggerSlot={triggerSlot}
      hideDelay={trigger === 'hover' ? 120 : 100}
      plugins={plugins}
      popupClass={POPUP_CLASS}
      triggerClass=""
      closeOnClickOutside
      onVisibleChange={onVisibleChange}
    >
      <div onMouseLeave={() => setHover({ ...WORK_DOC_TABLE_PICKER_INITIAL_HOVER })}>
        <p className="mb-1.5 px-0.5 text-xs leading-none text-[var(--text-color-secondary)]">
          {hover.row} × {hover.col}
        </p>

        <div role="group" aria-label={t('commonDocEditor.insertTable')} className="grid grid-cols-10 gap-0.5">
          {SIZES.map((row) =>
            SIZES.map((col) => (
              <button
                key={`${row}-${col}`}
                type="button"
                aria-label={`${row} × ${col}`}
                className={[
                  'h-4 w-4 rounded-sm border transition-colors duration-100',
                  isWorkDocTablePickerCellActive({ row, col }, hover)
                    ? 'border-[var(--brand-color-6)] bg-[var(--button-brand-tint-active-bg)]'
                    : 'border-[var(--border-color)] bg-transparent',
                ].join(' ')}
                onMouseEnter={() => setHover({ row, col })}
                onClick={() => onPick(row, col)}
              />
            )),
          )}
        </div>
      </div>
    </CwPopup>
  )
}

export default BsDocumentTablePicker
