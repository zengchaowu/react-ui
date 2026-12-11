import { useEffect, useRef } from 'react'
import { CwPopup } from '../CwPopup/CwPopup'
import { CwButton } from '../CwButton/CwButton'
import type {
  PopupPluginFunction,
  VirtualElement,
} from '@zengchaowu/ui-shared/components/CwPopup/types/state'
import { createDimensions } from '@zengchaowu/ui-shared/components/CwPopup/plugins/dimensions'
import { createFlip } from '@zengchaowu/ui-shared/components/CwPopup/plugins/flip'
import { createPosition } from '@zengchaowu/ui-shared/components/CwPopup/plugins/position'
import { createOffset } from '@zengchaowu/ui-shared/components/CwPopup/plugins/offset'
import { createPreventOverflow } from '@zengchaowu/ui-shared/components/CwPopup/plugins/prevent-overflow'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'
import { DocToolbarIcon } from './DocToolbarIcon'
import type { BsDocumentLinkStyle } from './useDocumentLink'

const plugins: PopupPluginFunction[] = [
  createDimensions(),
  createFlip({ padding: 8 }),
  createPosition(),
  createOffset({ offset: 8 }),
  createPreventOverflow({ padding: 8 }),
]

const fieldClass =
  'h-9 w-full rounded-md border-0 bg-[var(--bg-color-secondarycontainer)] px-2.5 text-sm text-[var(--text-color-primary)] outline-none placeholder:text-[var(--text-color-secondary)] focus:ring-1 focus:ring-[var(--brand-color-6)]'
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
  const urlRef = useRef<HTMLInputElement | null>(null)
  const canSave = url.trim().length > 0

  useEffect(() => {
    if (!modelValue) return
    requestAnimationFrame(() => {
      urlRef.current?.focus()
      urlRef.current?.select()
    })
  }, [modelValue])

  return (
    <CwPopup
      modelValue={modelValue}
      virtualReference={reference}
      placement="top-start"
      trigger="manual"
      plugins={plugins}
      popupClass="w-[26rem] rounded-xl border border-[var(--border-color)] bg-[var(--bg-color-container)] p-4 ![box-shadow:var(--shadow-2)]"
      triggerClass=""
      closeOnClickOutside
      dismissGraceMs={250}
      onUpdateModelValue={onChange}
    >
      <div className="flex flex-col gap-3">
        <label className="flex items-center gap-3">
          <span className={labelClass}>{t('commonDocEditor.linkPopupTitle')}</span>
          <input
            value={title}
            type="text"
            className={fieldClass}
            placeholder={t('commonDocEditor.linkPopupTitle')}
            onChange={(event) => onTitleChange(event.target.value)}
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
          <input
            ref={urlRef}
            value={url}
            type="text"
            className={fieldClass}
            placeholder={t('commonDocEditor.linkAddPlaceholder')}
            onChange={(event) => onUrlChange(event.target.value)}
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
            <label className="flex cursor-pointer items-center gap-1.5">
              <input
                type="radio"
                name="cw-doc-link-style"
                value="link"
                checked={linkStyle === 'link'}
                className="accent-[var(--brand-color-6)]"
                onChange={() => onLinkStyleChange('link')}
              />
              <span>{t('commonDocEditor.linkStyleLink')}</span>
            </label>
            <label
              className="flex cursor-default items-center gap-1.5 opacity-40"
              title={t('commonDocEditor.insertComingSoon')}
            >
              <input type="radio" name="cw-doc-link-style" value="card" disabled />
              <span>{t('commonDocEditor.linkStyleCard')}</span>
            </label>
          </div>
        </div>

        <div className="mt-1 flex items-center justify-between border-t border-[var(--border-color)] pt-3">
          {editing ? (
            <button
              type="button"
              className="inline-flex items-center gap-1.5 border-0 bg-transparent px-0 text-sm text-[var(--text-color-secondary)] transition-colors hover:text-[var(--text-color-primary)]"
              onClick={onRemove}
            >
              <DocToolbarIcon name="unlink" />
              <span>{t('commonDocEditor.linkUnlink')}</span>
            </button>
          ) : (
            <span />
          )}
          <CwButton type="primary" size="small" disabled={!canSave} onClick={onSave}>
            {t('commonDocEditor.linkSave')}
          </CwButton>
        </div>
      </div>
    </CwPopup>
  )
}

export default BsDocumentLinkPopup
