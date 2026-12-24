import { DOC_GLYPH_ICONS, type DocGlyphIconName } from '@zengchaowu/ui-shared/components/BsDocumentEditor/docGlyphIcons'

export interface DocGlyphIconProps {
  name: DocGlyphIconName
  size?: number | string
  className?: string
}

/**
 * 文档内联字形图标：渲染 ui-shared 里的 `DOC_GLYPH_ICONS`。
 *
 * 图标数据只有一份（参考稿的 16×16 sprite），Vue / React 两端只负责渲染：
 * `accent` 段取品牌色强调，`stroke` 段用描边绘制。
 */
export function DocGlyphIcon({ name, size = '16px', className }: DocGlyphIconProps) {
  const glyph = DOC_GLYPH_ICONS[name]
  const baseSize = typeof size === 'number' ? size : Number.parseFloat(size) || 16
  /**
   * 宽高按 viewBox 比例换算：字形不都是正方形（拖拽点是 8×16），
   * 统一塞进正方形会把点阵横向拉宽、撑满胶囊内容区。
   */
  const box = glyph.viewBox.split(/\s+/).map(Number)
  const width = Math.round((baseSize * (box[2] ?? 16)) / (box[3] ?? 16))
  return (
    <svg
      viewBox={glyph.viewBox}
      style={{ width: `${width}px`, height: `${baseSize}px` }}
      className={['block shrink-0', className].filter(Boolean).join(' ')}
      aria-hidden="true"
    >
      {glyph.paths.map((path, index) => (
        <path
          key={index}
          d={path.d}
          fill={path.stroke ? 'none' : path.accent ? 'var(--brand-color-6)' : 'currentColor'}
          stroke={path.stroke ? 'currentColor' : undefined}
          strokeWidth={path.stroke ? 2 : undefined}
          strokeLinecap="round"
          strokeLinejoin="round"
          fillRule="evenodd"
          clipRule="evenodd"
        />
      ))}
    </svg>
  )
}

export default DocGlyphIcon
