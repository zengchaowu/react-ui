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
  CW_GLASS_FROSTED_MENU_CHROME_CLASS,
  CW_GLASS_FROSTED_MENU_ITEM_CLASS,
  CW_GLASS_FROSTED_MENU_ITEM_HOVER_CLASS,
} from '@zengchaowu/ui-shared/components/CwContextMenu/styles'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'
import type { BsDocumentLinkStyle } from '@zengchaowu/ui-shared/components/BsDocumentEditor/linkStyle'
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
  /** 悬停链接当前的展示形态：链接 / 卡片 */
  linkStyle?: BsDocumentLinkStyle
  onChange: (value: boolean) => void
  onOpen: () => void
  onEdit: () => void
  onCopy: () => void
  onRemove: () => void
  onHover: (value: boolean) => void
  /** 切换链接展示形态 */
  onSetStyle: (style: BsDocumentLinkStyle) => void
}

/** 正文里鼠标悬停链接时的气泡：打开 / 编辑 / 复制 / 取消链接 */
export function BsDocumentLinkBubble({
  modelValue,
  reference,
  readonly,
  linkStyle,
  onChange,
  onOpen,
  onEdit,
  onCopy,
  onRemove,
  onHover,
  onSetStyle,
}: BsDocumentLinkBubbleProps) {
  const t = useCommonDocEditorText()
  const [styleMenuOpen, setStyleMenuOpen] = useState(false)
  useEffect(() => {
    if (!modelValue) setStyleMenuOpen(false)
  }, [modelValue])

  /** 切换链接展示形态：与当前一致时不重复写模型 */
  function chooseStyle(style: BsDocumentLinkStyle) {
    setStyleMenuOpen(false)
    if (style === (linkStyle ?? 'link')) return
    onSetStyle(style)
  }

  return (
    <CwPopup
      modelValue={modelValue}
      virtualReference={reference}
      placement="top"
      trigger="manual"
      plugins={plugins}
      popupClass={`${CW_GLASS_FROSTED_MENU_CHROME_CLASS} ![overflow:visible] ![box-shadow:var(--shadow-2)]`}
      triggerClass=""
      closeOnClickOutside
      onUpdateModelValue={onChange}
    >
      <div
        data-doc-link-bubble=""
        className="flex items-center p-1"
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
                <div className={`${CW_GLASS_FROSTED_MENU_CHROME_CLASS} absolute right-0 top-full z-[var(--z-index-float)] mt-1 w-32 p-1 ![box-shadow:var(--shadow-2)]`}>
                  <button
                    type="button"
                    className={`${CW_GLASS_FROSTED_MENU_ITEM_CLASS} ${CW_GLASS_FROSTED_MENU_ITEM_HOVER_CLASS} cursor-pointer`}
                    onMouseDown={(event) => {
                      event.preventDefault()
                      chooseStyle('link')
                    }}
                  >
                    <span className="flex-1 text-left">{t('commonDocEditor.linkStyleLink')}</span>
                    {(linkStyle ?? 'link') === 'link' ? <DocToolbarIcon name="check" /> : null}
                  </button>
                  <button
                    type="button"
                    className={`${CW_GLASS_FROSTED_MENU_ITEM_CLASS} ${CW_GLASS_FROSTED_MENU_ITEM_HOVER_CLASS} cursor-pointer`}
                    onMouseDown={(event) => {
                      event.preventDefault()
                      chooseStyle('card')
                    }}
                  >
                    <span className="flex-1 text-left">{t('commonDocEditor.linkStyleCard')}</span>
                    {linkStyle === 'card' ? <DocToolbarIcon name="check" /> : null}
                  </button>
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
