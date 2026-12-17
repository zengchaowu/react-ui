import { useEffect, useState } from 'react'
import { CwPopup } from '../CwPopup/CwPopup'
import { CwIcon } from '../CwIcon/CwIcon'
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
  CW_GLASS_FROSTED_MENU_ITEM_CLASS,
  CW_GLASS_FROSTED_MENU_ITEM_HOVER_CLASS,
} from '@zengchaowu/ui-shared/components/CwContextMenu/styles'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'
import { DocToolbarIcon } from './DocToolbarIcon'

const plugins: PopupPluginFunction[] = [
  createDimensions(),
  createFlip({ padding: 8 }),
  createPosition(),
  createOffset({ offset: 8 }),
  createPreventOverflow({ padding: 8 }),
]

const openBtnClass =
  'inline-flex h-7 items-center gap-1 rounded border-0 bg-transparent px-2 text-xs text-[var(--text-color-primary)] transition-colors hover:bg-[var(--bg-color-component-hover)]'
const iconBtnClass =
  'inline-flex h-7 w-7 items-center justify-center rounded border-0 bg-transparent text-[var(--text-color-primary)] transition-colors hover:bg-[var(--bg-color-component-hover)]'
const styleBtnClass =
  'inline-flex h-7 w-[2.125rem] items-center justify-center gap-1 rounded border-0 bg-transparent text-[var(--text-color-primary)] transition-colors hover:bg-[var(--bg-color-component-hover)]'
const dividerClass = 'mx-1 h-4 w-px shrink-0 bg-[var(--border-color)]'

export interface BsDocumentLinkBubbleProps {
  modelValue: boolean
  reference?: VirtualElement
  readonly?: boolean
  onChange: (value: boolean) => void
  onOpen: () => void
  onEdit: () => void
  onCopy: () => void
  onRemove: () => void
  onHover: (value: boolean) => void
}

/** 正文里鼠标悬停链接时的气泡：打开 / 编辑 / 复制 / 取消链接 */
export function BsDocumentLinkBubble({
  modelValue,
  reference,
  readonly,
  onChange,
  onOpen,
  onEdit,
  onCopy,
  onRemove,
  onHover,
}: BsDocumentLinkBubbleProps) {
  const t = useCommonDocEditorText()
  const [styleMenuOpen, setStyleMenuOpen] = useState(false)
  useEffect(() => {
    if (!modelValue) setStyleMenuOpen(false)
  }, [modelValue])

  return (
    <CwPopup
      modelValue={modelValue}
      virtualReference={reference}
      placement="top"
      trigger="manual"
      plugins={plugins}
      popupClass="rounded-md border border-[var(--border-color)] bg-[var(--bg-color-container)] p-1 ![box-shadow:var(--shadow-2)]"
      triggerClass=""
      closeOnClickOutside
      onUpdateModelValue={onChange}
    >
      <div
        data-doc-link-bubble=""
        className="flex items-center"
        onMouseEnter={() => onHover(true)}
        onMouseLeave={() => onHover(false)}
      >
        <button
          type="button"
          className={openBtnClass}
          onMouseDown={(event) => {
            event.preventDefault()
            onOpen()
          }}
        >
          <DocToolbarIcon name="open-link" />
          <span>{t('commonDocEditor.linkOpen')}</span>
        </button>

        {readonly ? null : (
          <>
            <span className={dividerClass} />

            <button
              type="button"
              className={iconBtnClass}
              title={t('commonDocEditor.linkEdit')}
              aria-label={t('commonDocEditor.linkEdit')}
              onMouseDown={(event) => {
                event.preventDefault()
                onEdit()
              }}
            >
              <DocToolbarIcon name="edit" />
            </button>
            <button
              type="button"
              className={iconBtnClass}
              title={t('commonDocEditor.linkCopy')}
              aria-label={t('commonDocEditor.linkCopy')}
              onMouseDown={(event) => {
                event.preventDefault()
                onCopy()
              }}
            >
              <DocToolbarIcon name="copy-link" />
            </button>
            <button
              type="button"
              className={iconBtnClass}
              title={t('commonDocEditor.linkUnlink')}
              aria-label={t('commonDocEditor.linkUnlink')}
              onMouseDown={(event) => {
                event.preventDefault()
                onRemove()
              }}
            >
              <DocToolbarIcon name="unlink" />
            </button>

            <span className={dividerClass} />

            <div className="relative">
              <button
                type="button"
                className={styleBtnClass}
                aria-expanded={styleMenuOpen}
                title={t('commonDocEditor.linkPopupStyle')}
                onMouseDown={(event) => {
                  event.preventDefault()
                  setStyleMenuOpen((open) => !open)
                }}
              >
                <DocToolbarIcon name="link-view" />
                <CwIcon name="common--dir--arrow-down-filled" prefix="icon" size={0.375} />
              </button>
              {styleMenuOpen ? (
                <div className="absolute right-0 top-full z-[var(--z-index-float)] mt-1 w-32 rounded-md border border-[var(--border-color)] bg-[var(--bg-color-container)] p-1 ![box-shadow:var(--shadow-2)]">
                  <div
                    className={`${CW_GLASS_FROSTED_MENU_ITEM_CLASS} ${CW_GLASS_FROSTED_MENU_ITEM_HOVER_CLASS}`}
                    onMouseDown={(event) => {
                      event.preventDefault()
                      setStyleMenuOpen(false)
                    }}
                  >
                    <span className="flex-1">{t('commonDocEditor.linkStyleLink')}</span>
                    <DocToolbarIcon name="check" />
                  </div>
                  <div
                    className={`${CW_GLASS_FROSTED_MENU_ITEM_CLASS} cursor-default opacity-40`}
                    title={t('commonDocEditor.insertComingSoon')}
                  >
                    <span className="flex-1">{t('commonDocEditor.linkStyleCard')}</span>
                    <span className="text-xs">{t('commonDocEditor.insertComingSoon')}</span>
                  </div>
                </div>
              ) : null}
            </div>
          </>
        )}
      </div>
    </CwPopup>
  )
}

export default BsDocumentLinkBubble
