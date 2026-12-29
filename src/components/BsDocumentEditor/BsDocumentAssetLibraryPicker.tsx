/**
 * 插入素材的二级菜单：列出宿主素材库里的图片，点选即插入图片节点。
 *
 * 列表由宿主注入的 `assetLibrary` 提供，组件只在首次展开时加载并缓存；
 * 组件库不认识具体来源（账号素材库 / 项目素材），也不持有任何接口地址。
 */
import { useEffect, useRef, useState } from 'react'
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
import type {
  BsDocumentAssetItem,
  BsDocumentAssetLibraryLoader,
} from '@zengchaowu/ui-shared/components/BsDocumentEditor/types'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'

const plugins: PopupPluginFunction[] = [
  createDimensions(),
  createFlip({ padding: 8 }),
  createPosition(),
  createOffset({ offset: 4 }),
  createPreventOverflow({ padding: 8 }),
]

const POPUP_CLASS = `${CW_GLASS_FROSTED_MENU_CHROME_CLASS} w-[16rem] p-2 ![box-shadow:var(--shadow-2)]`

export interface BsDocumentAssetLibraryPickerProps {
  modelValue?: boolean
  virtualReference?: VirtualElement
  trigger?: 'manual' | 'hover'
  triggerSlot?: ReactNode
  /** 宿主注入的素材库加载器 */
  loader?: BsDocumentAssetLibraryLoader
  onChange?: (value: boolean) => void
  onSelect: (url: string) => void
}

/** 插入素材的二级菜单 */
export function BsDocumentAssetLibraryPicker({
  modelValue,
  virtualReference,
  trigger = 'manual',
  triggerSlot,
  loader,
  onChange,
  onSelect,
}: BsDocumentAssetLibraryPickerProps) {
  const t = useCommonDocEditorText()
  const popupRef = useRef<CwPopupInstance | null>(null)
  const [items, setItems] = useState<BsDocumentAssetItem[]>([])
  const [loading, setLoading] = useState(false)
  const loadedRef = useRef(false)

  /** 首次展开时加载一次：素材库条目可能过期，关闭后不强制刷新，避免每次 hover 都打接口 */
  useEffect(() => {
    if (!modelValue || loadedRef.current || !loader) return
    let cancelled = false
    setLoading(true)
    loader()
      .then((list) => {
        if (cancelled) return
        setItems(list)
        loadedRef.current = true
      })
      .catch(() => {
        if (!cancelled) setItems([])
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [modelValue, loader])

  function onPick(url: string) {
    popupRef.current?.hide()
    onSelect(url)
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
      {loading ? (
        <div className="px-2 py-3 text-center text-xs text-[var(--text-color-secondary)]">
          {t('commonDocEditor.assetLoading')}
        </div>
      ) : items.length === 0 ? (
        <div className="px-2 py-3 text-center text-xs text-[var(--text-color-secondary)]">
          {t('commonDocEditor.assetEmpty')}
        </div>
      ) : (
        <div className="grid max-h-[220px] grid-cols-3 gap-1.5 overflow-y-auto">
          {items.map((item) => (
            <button
              key={item.url}
              type="button"
              className="group flex flex-col gap-1 rounded-md p-1 hover:bg-[var(--bg-color-component-hover)]"
              title={item.name || ''}
              onClick={() => onPick(item.url)}
            >
              <img
                src={item.url}
                alt={item.name || ''}
                className="h-14 w-full rounded object-cover"
                loading="lazy"
              />
              {item.name ? (
                <span className="truncate text-[length:var(--font-size-caption)] text-[var(--text-color-secondary)]">
                  {item.name}
                </span>
              ) : null}
            </button>
          ))}
        </div>
      )}
    </CwPopup>
  )
}

export default BsDocumentAssetLibraryPicker
