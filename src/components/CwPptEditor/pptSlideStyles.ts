import type { CSSProperties } from 'react'
import { tokenSolidColors } from '@zengchaowu/ui-shared/assets/tokens/tokenSolidColors'
import { pptEditorBase } from '@zengchaowu/ui-shared/components/CwPptEditor/styles'
import type {
  CwPptBorderSide,
  CwPptBox,
  CwPptImage,
  CwPptLine,
  CwPptSlide,
  CwPptTextParagraph,
  CwPptTextRun,
} from '@zengchaowu/ui-shared/components/CwPptEditor/types'
import {
  polygonClipPathFromPoints100,
  roundRectRadiusPercent,
} from '@zengchaowu/ui-shared/components/CwPptEditor/functions/presetGeometry'
import { gradientBackgroundCss } from '@zengchaowu/ui-shared/components/CwPptEditor/functions/gradientFill'

/**
 * PPT 幻灯片元素 → CSS 的纯计算（无 React 状态、无 DOM 访问）。
 *
 * 所有函数都以「当前幻灯片实际渲染尺寸」为上下文闭包，父组件只调用结果；
 * 由 `createPptSlideStyleResolvers` 一次性产出，避免把十几条样式公式堆在组件里。
 */

/** 幻灯片落版区域尺寸（CSS 像素） */
export interface PptSlideMetrics {
  /** 实际渲染宽度 */
  slideWidth: number
  /** 实际渲染高度 */
  slideHeight: number
  /** 文档高度（磅） */
  deckHeight: number
}

/** 字体回退栈（未指定 family 时使用） */
export const PPT_FONT_FALLBACK = '"Microsoft YaHei", "PingFang SC", "Segoe UI", sans-serif'

/**
 * 生成幻灯片元素样式解析器。
 *
 * @param metrics 当前幻灯片实际渲染尺寸
 * @returns 覆盖图片 / 文本框 / 线条 / 段落 / 字号的样式函数集合
 */
export function createPptSlideStyleResolvers(metrics: PptSlideMetrics) {
  const { slideWidth, slideHeight, deckHeight } = metrics
  const scale = slideHeight / Math.max(deckHeight, 1)

  function pptHexChannels(hex: string): [number, number, number] {
    const value = hex.replace('#', '').padStart(6, '0').slice(0, 6)
    return [
      parseInt(value.slice(0, 2), 16),
      parseInt(value.slice(2, 4), 16),
      parseInt(value.slice(4, 6), 16),
    ]
  }

  function fillCssColor(fill: string, opacity?: number): string {
    const o = opacity ?? 1
    if (o >= 0.999) return fill
    const [r, g, b] = pptHexChannels(fill)
    return `rgba(${r},${g},${b},${o})` // design-token-check: ignore — 文档色 + 透明度动态合成，CSS var 无法表达
  }

  function strokeCssColor(color: string, opacity?: number): string {
    return fillCssColor(color, opacity)
  }

  function frameStyle(frame: {
    x: number
    y: number
    w: number
    h: number
    z?: number
  }): CSSProperties {
    return {
      left: `${frame.x * 100}%`,
      top: `${frame.y * 100}%`,
      width: `${frame.w * 100}%`,
      height: `${frame.h * 100}%`,
      zIndex: frame.z ?? 0, // design-token-check: ignore — 叠放层级来自文档元素顺序
    }
  }

  function borderWidthPx(box: CwPptBox): number {
    return Math.max(1, (box.borderWidthPt || 1) * scale)
  }

  function cellSideBorderCss(
    side: CwPptBorderSide | undefined,
  ): string | undefined {
    if (!side) return undefined
    const w = Math.max(0.5, side.widthPt * scale)
    const dash = side.dash && side.dash !== 'solid' ? side.dash : 'solid'
    const color =
      side.opacity !== undefined && side.opacity < 0.999
        ? strokeCssColor(side.color, side.opacity)
        : side.color
    return `${w}px ${dash} ${color}`
  }

  /* -------------------------------- 图片 -------------------------------- */

  function isFullBleedImage(image: CwPptImage): boolean {
    return image.x <= 0.02 && image.y <= 0.02 && image.w >= 0.96 && image.h >= 0.96
  }

  function imageClass(image: CwPptImage): string {
    if (isFullBleedImage(image)) return pptEditorBase.imageCover
    if (image.crop) return pptEditorBase.imageCrop
    return pptEditorBase.image
  }

  function imageFrameStyle(image: CwPptImage): CSSProperties {
    const base = frameStyle(image)
    const crop = image.crop
    if (!crop) return base
    return {
      ...base,
      objectFit: 'fill' as const,
      clipPath: `inset(${crop.top * 100}% ${crop.right * 100}% ${crop.bottom * 100}% ${crop.left * 100}%)`,
    }
  }

  /* -------------------------------- 线条 -------------------------------- */

  function linePolylineAttr(line: CwPptLine): string {
    if (!line.polyline?.length) return ''
    return line.polyline.map((point) => `${point.x},${point.y}`).join(' ')
  }

  function effectiveLineRot(line: CwPptLine): number {
    const rot = line.rot ?? 0
    return Math.abs(rot) < 0.5 ? 0 : rot
  }

  function lineDiagonalPoint(line: CwPptLine) {
    let x1 = 0
    let y1 = 0
    let x2 = 100
    let y2 = 100
    if (line.flipH) {
      x1 = 100 - x1
      x2 = 100 - x2
    }
    if (line.flipV) {
      y1 = 100 - y1
      y2 = 100 - y2
    }
    return { x1, y1, x2, y2 }
  }

  function linePoint(line: CwPptLine) {
    if (effectiveLineRot(line)) return lineDiagonalPoint(line)
    const w = Math.abs(line.w)
    const h = Math.abs(line.h)
    if (w > 0 && h > 0) {
      const ratio = Math.max(w, h) / Math.min(w, h)
      if (ratio >= 4) {
        if (w < h) {
          let x1 = 50
          let y1 = 0
          let x2 = 50
          let y2 = 100
          if (line.flipV) {
            y1 = 100 - y1
            y2 = 100 - y2
          }
          return { x1, y1, x2, y2 }
        }
        let x1 = 0
        let y1 = 50
        let x2 = 100
        let y2 = 50
        if (line.flipH) {
          x1 = 100 - x1
          x2 = 100 - x2
        }
        return { x1, y1, x2, y2 }
      }
    }
    return lineDiagonalPoint(line)
  }

  function lineFrameStyle(line: CwPptLine): CSSProperties {
    const style = frameStyle(line)
    const rot = effectiveLineRot(line)
    if (!rot) return style
    return {
      ...style,
      transform: `rotate(${rot}deg)`,
      transformOrigin: 'center center',
    }
  }

  function lineWidthPx(line: CwPptLine): number {
    return Math.max(1, (line.widthPt || 1) * scale)
  }

  /* -------------------------------- 文本框 -------------------------------- */

  function fontPxFromPt(fontSizePt: number): number {
    const slidePt = Math.max(deckHeight, 1)
    return Math.max(1, fontSizePt * (slideHeight / slidePt))
  }

  function estimateNormAutofitPx(box: CwPptBox, basePx: number): number {
    const pad = box.padding
    const innerW = Math.max(
      12,
      box.w * slideWidth - ((pad?.left ?? 0) + (pad?.right ?? 0)) * slideWidth,
    )
    const innerH = Math.max(
      12,
      box.h * slideHeight - ((pad?.top ?? 0) + (pad?.bottom ?? 0)) * slideHeight,
    )
    let px = basePx
    const lines = (box.text || '').split('\n')
    for (let attempt = 0; attempt < 24; attempt += 1) {
      const totalLines = lines.reduce((sum, line) => {
        const charWidth = px * 0.52
        const lineWidth = Math.max(1, line.length) * charWidth
        return sum + Math.max(1, Math.ceil(lineWidth / innerW))
      }, 0)
      if (totalLines * px * 1.12 <= innerH) return px
      px *= 0.9
    }
    return Math.max(6, px)
  }

  /** 字号磅值 → 预览像素；`textFit === 'norm'` 时按文本框尺寸迭代收缩 */
  function displayFontPx(box: CwPptBox, fontSizePt?: number): number {
    const base = fontPxFromPt(fontSizePt ?? box.fontSize)
    const multiPara = (box.paragraphs?.length ?? 0) > 1
    if (box.textFit === 'norm' && box.text?.trim() && !multiPara) {
      return estimateNormAutofitPx(box, base)
    }
    return base
  }

  function textPaddingStyle(box: CwPptBox): CSSProperties {
    const pad = box.padding
    if (!pad) return {}
    return {
      boxSizing: 'border-box' as const,
      paddingTop: `${pad.top * slideHeight}px`,
      paddingRight: `${pad.right * slideWidth}px`,
      paddingBottom: `${pad.bottom * slideHeight}px`,
      paddingLeft: `${pad.left * slideWidth}px`,
    }
  }

  function boxTextClipStyle(box: CwPptBox): CSSProperties {
    if (!box.polygonPoints) return {}
    return { clipPath: polygonClipPathFromPoints100(box.polygonPoints) }
  }

  function boxTextLayoutStyle(box: CwPptBox): CSSProperties {
    const justify =
      box.vAnchor === 'center'
        ? 'center'
        : box.vAnchor === 'bottom'
          ? 'flex-end'
          : 'flex-start'
    return {
      display: 'flex',
      flexDirection: 'column' as const,
      justifyContent: justify,
      ...textPaddingStyle(box),
      ...boxTextClipStyle(box),
    }
  }

  function textFontFamily(value?: string): CSSProperties {
    return { fontFamily: value || PPT_FONT_FALLBACK }
  }

  function fontWeightStyle(bold?: boolean): CSSProperties {
    return bold ? { fontWeight: 700 as const } : {}
  }

  function paragraphBlockStyle(box: CwPptBox, para: CwPptTextParagraph): CSSProperties {
    return {
      fontSize: `${displayFontPx(box, para.fontSize)}px`,
      lineHeight: para.lineHeight ?? 1.1,
      color: para.color || box.color || tokenSolidColors.docInk,
      textAlign: para.align || box.align || 'left',
      whiteSpace: 'pre-wrap' as const,
      wordBreak: 'break-word' as const,
      ...textFontFamily(para.fontFamily || box.fontFamily),
      ...fontWeightStyle(para.bold && !para.runs?.length),
    }
  }

  function runTextStyle(box: CwPptBox, run: CwPptTextRun): CSSProperties {
    return {
      fontSize: `${displayFontPx(box, run.fontSize)}px`,
      color: run.color,
      ...textFontFamily(run.fontFamily || box.fontFamily),
      ...fontWeightStyle(run.bold),
    }
  }

  function textStyle(box: CwPptBox): CSSProperties {
    return {
      fontSize: `${displayFontPx(box)}px`,
      lineHeight: 1.12,
      whiteSpace: 'pre-wrap' as const,
      wordBreak: 'break-word' as const,
      color: box.color || tokenSolidColors.docInk,
      textAlign: box.align || 'left',
      ...textFontFamily(box.fontFamily),
      ...fontWeightStyle(box.bold),
      ...textPaddingStyle(box),
    }
  }

  function boxTextSurfaceStyle(box: CwPptBox): CSSProperties {
    return { ...textStyle(box), ...boxTextClipStyle(box) }
  }

  /* -------------------------------- 形状框 -------------------------------- */

  function boxPolygonFill(box: CwPptBox): string {
    if (!box.fill) return 'transparent'
    return fillCssColor(box.fill, box.fillOpacity)
  }

  function boxSvgStrokeWidth(box: CwPptBox): number {
    const boxWpx = box.w * slideWidth
    const boxHpx = box.h * slideHeight
    const minPx = Math.max(1, Math.min(boxWpx, boxHpx))
    return (borderWidthPx(box) / minPx) * 100
  }

  function boxSvgStrokeDash(box: CwPptBox): string | undefined {
    if (!box.borderDash || box.borderDash === 'solid') return undefined
    if (box.borderDash === 'dotted') return '2 4'
    return '6 4'
  }

  function boxFrameStyle(box: CwPptBox): CSSProperties {
    const style: CSSProperties = { ...frameStyle(box) }
    const rot = box.rot ?? 0
    if (Math.abs(rot) >= 0.5) {
      style.transform = `rotate(${rot}deg)`
      style.transformOrigin = 'center center'
    }
    if (box.polygonPoints) {
      style.backgroundColor = 'transparent'
    }
    if (box.geomPreset === 'ellipse') style.borderRadius = '50%'
    if (box.geomPreset === 'roundRect') {
      const shortPx = Math.min(box.w * slideWidth, box.h * slideHeight)
      const frac = (box.roundRectRadius ?? roundRectRadiusPercent()) / 100
      style.borderRadius = `${frac * shortPx}px`
    }
    if (box.fillGradient && !box.polygonPoints) {
      style.backgroundImage = gradientBackgroundCss(box.fillGradient)
    } else if (box.fill && !box.polygonPoints) {
      style.backgroundColor = fillCssColor(box.fill, box.fillOpacity)
    }
    if (box.borders) {
      style.boxSizing = 'border-box'
      if (!style.backgroundColor) style.backgroundColor = 'transparent'
      const top = cellSideBorderCss(box.borders.top)
      const right = cellSideBorderCss(box.borders.right)
      const bottom = cellSideBorderCss(box.borders.bottom)
      const left = cellSideBorderCss(box.borders.left)
      if (top) style.borderTop = top
      if (right) style.borderRight = right
      if (bottom) style.borderBottom = bottom
      if (left) style.borderLeft = left
    } else if (box.borderColor && !box.polygonPoints) {
      const w = borderWidthPx(box)
      const dash = box.borderDash && box.borderDash !== 'solid' ? box.borderDash : 'solid'
      style.boxSizing = 'border-box'
      style.backgroundColor = style.backgroundColor || 'transparent'
      style.border = `${w}px ${dash} ${strokeCssColor(box.borderColor, box.borderOpacity)}`
    }
    return style
  }

  /* -------------------------------- 幻灯片 -------------------------------- */

  function slideHasFullBleedBackground(slide: CwPptSlide | undefined): boolean {
    return slide?.images.some((image) => isFullBleedImage(image)) ?? false
  }

  function slideStyle(
    slide: CwPptSlide | undefined,
    slot: { top: number; height: number } | undefined,
  ): CSSProperties {
    const coverBg = slideHasFullBleedBackground(slide)
    return {
      top: `${slot?.top ?? 0}px`,
      height: `${slot?.height ?? 0}px`,
      backgroundColor: coverBg ? 'transparent' : slide?.background || tokenSolidColors.white,
    }
  }

  return {
    imageClass,
    imageFrameStyle,
    linePolylineAttr,
    linePoint,
    lineFrameStyle,
    lineWidthPx,
    fontPxFromPt,
    displayFontPx,
    boxTextLayoutStyle,
    boxTextSurfaceStyle,
    paragraphBlockStyle,
    runTextStyle,
    boxPolygonFill,
    boxSvgStrokeWidth,
    boxSvgStrokeDash,
    boxFrameStyle,
    slideStyle,
  }
}

/** 幻灯片绘制层（按 z 排序后渲染） */
export type SlidePaintLayer =
  | { kind: 'image'; id: string; z: number; image: CwPptImage }
  | { kind: 'box'; id: string; z: number; box: CwPptBox }
  | { kind: 'line'; id: string; z: number; line: CwPptLine }

/**
 * 把一页幻灯片拆成按 z 升序的绘制层。
 *
 * @param slide 幻灯片
 * @returns 绘制层列表
 */
export function slidePaintLayers(slide?: CwPptSlide): SlidePaintLayer[] {
  if (!slide) return []
  const layers: SlidePaintLayer[] = []
  for (const image of slide.images) {
    layers.push({ kind: 'image', id: image.id, z: image.z ?? 0, image })
  }
  for (const box of slide.boxes) {
    layers.push({ kind: 'box', id: box.id, z: box.z ?? 0, box })
  }
  for (const line of slide.lines ?? []) {
    layers.push({ kind: 'line', id: line.id, z: line.z ?? 0, line })
  }
  layers.sort((a, b) => a.z - b.z)
  return layers
}