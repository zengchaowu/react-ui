import { useEffect, useRef } from 'react'
import { CwPopup } from '../CwPopup/CwPopup'
import { CwButton } from '../CwButton/CwButton'
import { CwInput } from '../CwInput/CwInput'
import type { CwInputHandle } from '../CwInput/types'
import { CwRadio } from '../CwRadio/CwRadio'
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
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'
import { DocToolbarIcon } from './DocToolbarIcon'
import type { BsDocumentLinkStyle } from '@zengchaowu/ui-shared/components/BsDocumentEditor/linkStyle'

const plugins: PopupPluginFunction[] = [
  createDimensions(),
  createFlip({ padding: 8 }),
  createPosition(),
  createOffset({ offset: 8 }),
  createPreventOverflow({ padding: 8 }),
]

const labelClass = 'w-10 shrink-0 text-sm text-[var(--text-color-secondary)]'

export interface BsDocumentLinkPopupProps {
  modelValue: boolean
  reference?: VirtualElement
  editing: boolean
  title: string
  url: string
  linkStyle: BsDocumentLinkStyle
  onChange: (value: boolean) => void
  onTitleChange: (value: string) => void
  onUrlChange: (value: string) => void
  onLinkStyleChange: (value: BsDocumentLinkStyle) => void
  onSave: () => void
  onRemove: () => void
}

/** 链接编辑弹窗：标题 / 地址 / 风格，回车保存 */
export function BsDocumentLinkPopup({
  modelValue,
  reference,
  editing,
  title,
  url,
  linkStyle,
  onChange,
  onTitleChange,
  onUrlChange,
  onLinkStyleChange,
  onSave,
  onRemove,
}: BsDocumentLinkPopupProps) {
  const t = useCommonDocEditorText()
  const urlRef = useRef<CwInputHandle | null>(null)
  const canSave = url.trim().length > 0

  useEffect(() => {
    if (!modelValue) return
    requestAnimationFrame(() => {
      urlRef.current?.focus()
      urlRef.current?.inputRef?.select()
    })
  }, [modelValue])

  return (
    <CwPopup
      modelValue={modelValue}
      virtualReference={reference}
      placement="top-start"
      trigger="manual"
      plugins={plugins}
      popupClass={`${CW_GLASS_FROSTED_MENU_CHROME_CLASS} w-[26rem] p-4 ![box-shadow:var(--shadow-2)]`}
      triggerClass=""
      closeOnClickOutside
      dismissGraceMs={250}
      onUpdateModelValue={onChange}
    >
      <div className="flex flex-col gap-3">
        <label className="flex items-center gap-3">
          <span className={labelClass}>{t('commonDocEditor.linkPopupTitle')}</span>
          <CwInput
            value={title}
            className="min-w-0 flex-1"
            size="medium"
            clearable={false}
            placeholder={t('commonDocEditor.linkPopupTitle')}
            onChange={onTitleChange}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && canSave) {
                event.preventDefault()
                onSave()
              }
            }}
          />
        </label>

        <label className="flex items-center gap-3">
          <span className={labelClass}>{t('commonDocEditor.linkPopupUrl')}</span>
          <CwInput
            ref={urlRef}
            value={url}
            className="min-w-0 flex-1"
            size="medium"
            clearable={false}
            placeholder={t('commonDocEditor.linkAddPlaceholder')}
            onChange={onUrlChange}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && canSave) {
                event.preventDefault()
                onSave()
              }
            }}
          />
        </label>

        <div className="flex items-center gap-3">
          <span className={labelClass}>{t('commonDocEditor.linkPopupStyle')}</span>
          <div className="flex items-center gap-4 text-sm text-[var(--text-color-primary)]">
            <CwRadio
              value={linkStyle === 'link'}
              size="small"
              onChange={() => onLinkStyleChange('link')}
            >
              {t('commonDocEditor.linkStyleLink')}
            </CwRadio>
            <CwRadio
              value={linkStyle === 'card'}
              size="small"
              disabled
              title={t('commonDocEditor.insertComingSoon')}
            >
              {t('commonDocEditor.linkStyleCard')}
            </CwRadio>
          </div>
        </div>

        <div className="mt-1 flex items-center justify-between border-t border-[var(--border-color)] pt-3">
          {editing ? (
            <CwButton type="default" variant="text" size="medium" onClick={onRemove}>
              <span className="inline-flex items-center gap-1.5">
                <DocToolbarIcon name="unlink" />
                <span>{t('commonDocEditor.linkUnlink')}</span>
              </span>
            </CwButton>
          ) : (
            <span />
          )}
          <CwButton type="primary" size="medium" disabled={!canSave} onClick={onSave}>
            {t('commonDocEditor.linkSave')}
          </CwButton>
        </div>
      </div>
    </CwPopup>
  )
}

export default BsDocumentLinkPopup
