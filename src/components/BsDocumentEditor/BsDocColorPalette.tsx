import { CW_GLASS_FROSTED_MENU_CHROME_CLASS } from '@zengchaowu/ui-shared/components/CwContextMenu/styles'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'
import { CwIcon } from '../CwIcon/CwIcon'

export interface BsDocColorPaletteProps {
  /** 预设色块（10 列排布） */
  colors: readonly string[]
  /** 当前颜色，null 表示默认 / 无颜色 */
  value?: string | null
  /** 顶部「默认」项文案 */
  defaultLabel: string
  /** 默认色块背景；不传时渲染斜线表示清除颜色 */
  defaultSwatch?: string | null
  /** 嵌在其它面板里：不再画自己的卡片与阴影 */
  embedded?: boolean
  onSelect: (color: string | null) => void
}

/** 文档编辑器颜色面板：白色卡片 + 默认项 + 10 列预设色块（无自定义取色） */
export function BsDocColorPalette({
  colors,
  value,
  defaultLabel,
  defaultSwatch,
  embedded = false,
  onSelect,
}: BsDocColorPaletteProps) {
  const t = useCommonDocEditorText()

  return (
    <div className={embedded ? 'w-full' : `${CW_GLASS_FROSTED_MENU_CHROME_CLASS} w-[17rem] p-3 ![box-shadow:var(--shadow-2)]`}>
      <div className="mb-3 flex items-center justify-between">
        <button
          type="button"
          className="flex items-center gap-2 rounded py-0.5 text-xs text-[var(--text-color-primary)] transition-colors duration-150 hover:bg-[var(--bg-color-component-hover)]"
          onClick={() => onSelect(null)}
        >
          <span
            className="relative flex h-4 w-4 items-center justify-center rounded-sm border border-[var(--border-color)]"
            style={defaultSwatch ? { backgroundColor: defaultSwatch } : undefined}
          >
            {!defaultSwatch ? (
              <span className="pointer-events-none absolute left-1/2 top-1/2 h-px w-3 -translate-x-1/2 -translate-y-1/2 rotate-45 bg-[var(--text-color-secondary)]" />
            ) : null}
          </span>
          {defaultLabel}
        </button>
        <span className="pr-1 text-xs text-[var(--text-color-secondary)]">
          {t('commonDocEditor.standardPalette')}
        </span>
      </div>

      <div className="grid grid-cols-10 gap-1.5">
        {colors.map((color) => {
          const selected = (value ?? '').toLowerCase() === color.toLowerCase()
          return (
            <button
              key={color}
              type="button"
              className="flex h-4 w-4 items-center justify-center rounded-sm border border-black/10 transition-transform duration-150 hover:scale-110"
              style={{ backgroundColor: color }}
              title={color}
              aria-label={color}
              onClick={() => onSelect(color)}
            >
              {selected ? (
                <CwIcon
                  name="common--action--check-line"
                  prefix="icon"
                  size={0.75}
                  className="text-white"
                />
              ) : null}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export default BsDocColorPalette
