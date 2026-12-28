/**
 * 插入模板的二级菜单：列出 shared 里的模板骨架，点选后由插入面板插入对应块。
 *
 * 与表格行列选择器同一形态（右侧弹出），条目文案来自组件库 i18n；
 * 模板内容本身是 shared 的纯函数，组件只负责展示与回调。
 */
import { useRef } from 'react'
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
import {
  CW_GLASS_FROSTED_MENU_CHROME_CLASS,
  CW_GLASS_FROSTED_MENU_ITEM_CLASS,
  CW_GLASS_FROSTED_MENU_ITEM_HOVER_CLASS,
} from '@zengchaowu/ui-shared/components/CwContextMenu/styles'
import { DOC_TEMPLATES } from '@zengchaowu/shared/functions/editor/doc/docTemplates'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'

const plugins: PopupPluginFunction[] = [
  createDimensions(),
  createFlip({ padding: 8 }),
  createPosition(),
  createOffset({ offset: 4 }),
  createPreventOverflow({ padding: 8 }),
]

const POPUP_CLASS = `${CW_GLASS_FROSTED_MENU_CHROME_CLASS} w-[15rem] p-1 ![box-shadow:var(--shadow-2)]`

export interface BsDocumentTemplatePickerProps {
  modelValue?: boolean
  virtualReference?: VirtualElement
  trigger?: 'manual' | 'hover'
  triggerSlot?: ReactNode
  onChange?: (value: boolean) => void
  onSelect: (id: string) => void
}

/** 插入模板的二级菜单 */
export function BsDocumentTemplatePicker({
  modelValue,
  virtualReference,
  trigger = 'manual',
  triggerSlot,
  onChange,
  onSelect,
}: BsDocumentTemplatePickerProps) {
  const t = useCommonDocEditorText()
  const popupRef = useRef<CwPopupInstance | null>(null)

  function onPick(id: string) {
    popupRef.current?.hide()
    onSelect(id)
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
      onVisibleChange={onChange}
    >
      <div className="flex flex-col">
        {DOC_TEMPLATES.map((template) => (
          <button
            key={template.id}
            type="button"
            className={`${CW_GLASS_FROSTED_MENU_ITEM_CLASS} ${CW_GLASS_FROSTED_MENU_ITEM_HOVER_CLASS} flex cursor-pointer flex-col items-start`}
            onClick={() => onPick(template.id)}
          >
            <span className="text-sm text-[var(--text-color-primary)]">{t(template.labelKey)}</span>
            <span className="text-xs text-[var(--text-color-secondary)]">
              {t(template.descriptionKey)}
            </span>
          </button>
        ))}
      </div>
    </CwPopup>
  )
}

export default BsDocumentTemplatePicker
