import { CW_GLASS_FROSTED_MENU_CHROME_CLASS } from '@zengchaowu/ui-shared/components/CwContextMenu/styles'
import { excelToolbarBase } from '@zengchaowu/ui-shared/components/CwExcelEditor/styles'
import { CwIcon } from '../CwIcon/CwIcon'

export interface CwExcelColorPaletteProps {
  /** 预设色块（10 列排布） */
  colors: readonly string[]
  /** 当前颜色，null 表示默认 / 无填充 */
  value?: string | null
  /** 顶部「自动 / 无填充」项文案 */
  defaultLabel: string
  /** 默认色块背景；不传时渲染斜线表示清除颜色 */
  defaultSwatch?: string | null
  onSelect: (color: string | null) => void
}

export function CwExcelColorPalette({
  colors,
  value,
  defaultLabel,
  defaultSwatch,
  onSelect,
}: CwExcelColorPaletteProps) {
  return (
    <div className={`${CW_GLASS_FROSTED_MENU_CHROME_CLASS} ${excelToolbarBase.palette}`}>
      <button type="button" className={excelToolbarBase.paletteDefault} onClick={() => onSelect(null)}>
        <span
          className="relative flex h-4 w-4 items-center justify-center rounded-sm border border-[var(--cw-excel-border)]"
          style={defaultSwatch ? { backgroundColor: defaultSwatch } : undefined}
        >
          {!defaultSwatch ? (
            <span className="pointer-events-none absolute left-1/2 top-1/2 h-px w-3 -translate-x-1/2 -translate-y-1/2 rotate-45 bg-[var(--cw-excel-text-muted)]" />
          ) : null}
        </span>
        <span>{defaultLabel}</span>
      </button>
      <div className={excelToolbarBase.paletteGrid}>
        {colors.map((color) => {
          const selected = (value ?? '').toLowerCase() === color.toLowerCase()
          return (
            <button
              key={color}
              type="button"
              className={[excelToolbarBase.paletteSwatch, selected ? excelToolbarBase.paletteSwatchActive : '']
                .filter(Boolean)
                .join(' ')}
              style={{ backgroundColor: color }}
              title={color}
              aria-label={color}
              onClick={() => onSelect(color)}
            >
              {selected ? (
                <CwIcon name="common--action--check-line" prefix="icon" size={0.75} className="text-white" />
              ) : null}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export default CwExcelColorPalette
