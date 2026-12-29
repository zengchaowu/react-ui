import { useMemo, useState } from 'react'
import type { CSSProperties } from 'react'
import CwMarkdownCodeBlockFrame from '../CwMarkdown/blocks/CwMarkdownCodeBlockFrame'
import { useCommonChatKitText } from '../../i18n/domains/commonChatKit'
import {
  formatKlinePrice,
  parseKlineBlock,
  type KlinePoint,
} from '@zengchaowu/shared/functions/markdown/klineBlockParser'
import './CwChatMarkdownKlineBlock.css'
import type { CwChatMarkdownKlineBlockProps } from './types'

/** 画布逻辑尺寸：SVG 按 viewBox 等比缩放，窄屏可横向滚动 */
const VIEW_WIDTH = 640
const VIEW_HEIGHT = 300
const PADDING = { top: 12, right: 14, bottom: 26, left: 52 }
const PLOT_WIDTH = VIEW_WIDTH - PADDING.left - PADDING.right
const PLOT_HEIGHT = VIEW_HEIGHT - PADDING.top - PADDING.bottom

/** 横向网格线 + 右侧价格刻度 */
interface KlineYTick {
  value: number
  y: number
  label: string
}

/** X 轴时间标签 */
interface KlineXLabel {
  index: number
  text: string
  x: number
}

/** 由 K 线点集推导出的绘制几何（纯计算，便于与 Vue 版逐值对齐） */
interface KlineLayout {
  points: KlinePoint[]
  yTicks: KlineYTick[]
  xLabels: KlineXLabel[]
  stepWidth: number
  bodyWidth: number
  scaleY: (value: number) => number
  slotX: (index: number) => number
  centerX: (index: number) => number
  bodyX: (index: number) => number
  bodyY: (point: KlinePoint) => number
  bodyHeight: (point: KlinePoint) => number
}

/** A 股习惯：收盘不低于开盘视为上涨（涨红跌绿） */
function isUp(point: KlinePoint): boolean {
  return point.close >= point.open
}

/** 提示框内涨跌数值使用语义色 token（涨红跌绿） */
function candleColor(point: KlinePoint): string {
  return isUp(point) ? 'var(--error-color-6)' : 'var(--success-color-6)'
}

/** 按点集计算价格域与坐标映射；无数据时回落到 0~1 避免除零 */
function createKlineLayout(points: KlinePoint[]): KlineLayout {
  let min = Number.POSITIVE_INFINITY
  let max = Number.NEGATIVE_INFINITY
  for (const point of points) {
    if (point.low < min) min = point.low
    if (point.high > max) max = point.high
  }
  if (points.length === 0) {
    min = 0
    max = 1
  } else {
    const span = max - min
    const pad = span > 0 ? span * 0.08 : max * 0.02 || 1
    min -= pad
    max += pad
  }

  const scaleY = (value: number): number => {
    if (max === min) return PADDING.top
    return PADDING.top + ((max - value) / (max - min)) * PLOT_HEIGHT
  }

  const count = points.length
  const stepWidth = count > 0 ? PLOT_WIDTH / count : PLOT_WIDTH
  const bodyWidth = Math.max(2, Math.min(16, stepWidth * 0.62))
  const slotX = (index: number): number => PADDING.left + stepWidth * index
  const centerX = (index: number): number => slotX(index) + stepWidth / 2
  const bodyX = (index: number): number => centerX(index) - bodyWidth / 2
  const bodyY = (point: KlinePoint): number => Math.min(scaleY(point.open), scaleY(point.close))
  const bodyHeight = (point: KlinePoint): number =>
    Math.max(1, Math.abs(scaleY(point.open) - scaleY(point.close)))

  // 4 条横向网格线 + 价格标签
  const tickCount = 4
  const yTicks: KlineYTick[] = Array.from({ length: tickCount + 1 }, (_, i) => {
    const value = min + ((max - min) * i) / tickCount
    return { value, y: scaleY(value), label: formatKlinePrice(value) }
  })

  // X 轴最多 6 个时间标签，均匀抽稀
  const xLabels: KlineXLabel[] = []
  if (count > 0) {
    const labelCount = Math.min(6, count)
    const picked = new Map<number, string>()
    for (let i = 0; i < labelCount; i += 1) {
      const index = labelCount === 1 ? 0 : Math.round((i * (count - 1)) / (labelCount - 1))
      const raw = points[index]?.date ?? ''
      picked.set(index, raw.length > 10 ? `${raw.slice(0, 10)}…` : raw)
    }
    for (const [index, text] of picked) xLabels.push({ index, text, x: centerX(index) })
  }

  return {
    points,
    yTicks,
    xLabels,
    stepWidth,
    bodyWidth,
    scaleY,
    slotX,
    centerX,
    bodyX,
    bodyY,
    bodyHeight,
  }
}

/** 提示框贴顶展示；首末根蜡烛时改为左/右对齐，避免溢出容器 */
function tooltipStyleOf(index: number, count: number): CSSProperties {
  if (count === 0 || index < 0) return { left: '50%', transform: 'translateX(-50%)' }
  const ratio = (index + 0.5) / count
  if (ratio < 0.14) return { left: 0 }
  if (ratio > 0.86) return { right: 0 }
  return { left: `${ratio * 100}%`, transform: 'translateX(-50%)' }
}

/**
 * K 线围栏代码块：把 ```kline / ```candlestick 源码解析后用 SVG 绘制蜡烛图，
 * 悬停展示单根 OHLC；解析失败时回退源码。
 */
export default function CwChatMarkdownKlineBlock({
  block,
}: CwChatMarkdownKlineBlockProps) {
  const t = useCommonChatKitText()
  const [hoveredIndex, setHoveredIndex] = useState(-1)

  const parseResult = useMemo(() => parseKlineBlock(block.code), [block.code])
  const chart = parseResult.data ?? null
  const layout = useMemo(
    () => (parseResult.data ? createKlineLayout(parseResult.data.points) : null),
    [parseResult],
  )

  const hoveredPoint =
    layout && hoveredIndex >= 0 ? layout.points[hoveredIndex] ?? null : null

  const errorText =
    parseResult.errorCode === 'empty'
      ? t('commonChatKit.kline.empty')
      : t('commonChatKit.kline.parseError')

  const tooltipRows: Array<{
    key: string
    label: string
    value: string
    color?: string
  }> = []
  if (hoveredPoint) {
    const change = hoveredPoint.close - hoveredPoint.open
    const changePercent = hoveredPoint.open > 0 ? (change / hoveredPoint.open) * 100 : 0
    const sign = change >= 0 ? '+' : ''
    const color = candleColor(hoveredPoint)
    tooltipRows.push(
      {
        key: 'open',
        label: t('commonChatKit.kline.open'),
        value: formatKlinePrice(hoveredPoint.open),
      },
      {
        key: 'high',
        label: t('commonChatKit.kline.high'),
        value: formatKlinePrice(hoveredPoint.high),
      },
      {
        key: 'low',
        label: t('commonChatKit.kline.low'),
        value: formatKlinePrice(hoveredPoint.low),
      },
      {
        key: 'close',
        label: t('commonChatKit.kline.close'),
        value: formatKlinePrice(hoveredPoint.close),
        color,
      },
      {
        key: 'change',
        label: t('commonChatKit.kline.change'),
        value: `${sign}${formatKlinePrice(change)} (${sign}${changePercent.toFixed(2)}%)`,
        color,
      },
    )
  }

  return (
    <CwMarkdownCodeBlockFrame languageLabel="kline" copyText={block.code}>
      <div className="cw-kline min-w-0 p-3">
        {parseResult.errorCode ? (
          <div className="min-w-0 space-y-2">
            <p className="m-0 text-xs text-[var(--error-color-6)]">{errorText}</p>
            <pre className="m-0 overflow-x-auto whitespace-pre-wrap break-words font-mono text-xs text-[var(--text-color-secondary)]">
              <code>{block.code}</code>
            </pre>
          </div>
        ) : chart && layout ? (
          <div className="min-w-0">
            {chart.title ? (
              <div className="mb-1 truncate text-sm font-medium text-[var(--text-color-primary)]">
                {chart.title}
              </div>
            ) : null}

            <div
              className="cw-kline__viewport relative min-w-0"
              onPointerLeave={() => setHoveredIndex(-1)}
            >
              <svg
                className="cw-kline__svg block h-auto w-full min-w-[28.75rem] select-none"
                viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
                role="img"
                aria-label="kline chart"
              >
                {/* 横向网格与 Y 轴价格刻度 */}
                <g>
                  {layout.yTicks.map((tick) => (
                    <line
                      key={`grid-${tick.value}`}
                      className="cw-kline__grid-line"
                      x1={PADDING.left}
                      x2={VIEW_WIDTH - PADDING.right}
                      y1={tick.y}
                      y2={tick.y}
                      strokeWidth={1}
                      strokeDasharray="3 4"
                    />
                  ))}
                  {layout.yTicks.map((tick) => (
                    <text
                      key={`y-${tick.value}`}
                      x={PADDING.left - 6}
                      y={tick.y + 3.5}
                      textAnchor="end"
                      fontSize={10}
                      className="cw-kline__axis-text"
                    >
                      {tick.label}
                    </text>
                  ))}
                </g>

                {/* X 轴时间刻度 */}
                {layout.xLabels.map((label) => (
                  <text
                    key={`x-${label.index}-${label.text}`}
                    x={label.x}
                    y={VIEW_HEIGHT - 8}
                    textAnchor="middle"
                    fontSize={10}
                    className="cw-kline__axis-text"
                  >
                    {label.text}
                  </text>
                ))}

                {/* 蜡烛：影线 + 实体（A 股习惯：涨红跌绿） */}
                {layout.points.map((point, index) => (
                  <g key={`candle-${index}`}>
                    <line
                      className={`cw-kline__wick ${
                        isUp(point) ? 'cw-kline__wick--up' : 'cw-kline__wick--down'
                      }`}
                      x1={layout.centerX(index)}
                      x2={layout.centerX(index)}
                      y1={layout.scaleY(point.high)}
                      y2={layout.scaleY(point.low)}
                      strokeWidth={1}
                    />
                    <rect
                      className={`cw-kline__body ${
                        isUp(point) ? 'cw-kline__body--up' : 'cw-kline__body--down'
                      }`}
                      x={layout.bodyX(index)}
                      y={layout.bodyY(point)}
                      width={layout.bodyWidth}
                      height={layout.bodyHeight(point)}
                      opacity={hoveredIndex === -1 || hoveredIndex === index ? 1 : 0.55}
                      rx={1}
                    />
                  </g>
                ))}

                {/* 悬停十字线 */}
                {hoveredPoint ? (
                  <line
                    className="cw-kline__crosshair"
                    x1={layout.centerX(hoveredIndex)}
                    x2={layout.centerX(hoveredIndex)}
                    y1={PADDING.top}
                    y2={VIEW_HEIGHT - PADDING.bottom}
                    strokeWidth={1}
                  />
                ) : null}

                {/* 悬停热区：每根蜡烛一个透明矩形 */}
                {layout.points.map((point, index) => (
                  <rect
                    key={`hit-${index}`}
                    x={layout.slotX(index)}
                    y={PADDING.top}
                    width={layout.stepWidth}
                    height={VIEW_HEIGHT - PADDING.top - PADDING.bottom}
                    fill="transparent"
                    onPointerEnter={() => setHoveredIndex(index)}
                  />
                ))}
              </svg>

              {/* 悬停 OHLC 提示框 */}
              {hoveredPoint ? (
                <div
                  className="cw-kline__tooltip pointer-events-none absolute top-0 z-[var(--z-index-above)] min-w-[7.5rem] rounded-md border border-[var(--border-color)] bg-[var(--bg-color-component)] px-2.5 py-1.5 text-xs shadow-lg"
                  style={tooltipStyleOf(hoveredIndex, layout.points.length)}
                >
                  <div className="mb-1 font-medium text-[var(--text-color-primary)]">
                    {hoveredPoint.date || '—'}
                  </div>
                  {tooltipRows.map((row) => (
                    <div
                      key={row.key}
                      className="flex items-center justify-between gap-3 leading-5"
                    >
                      <span className="text-[var(--text-color-secondary)]">{row.label}</span>
                      <span
                        className="font-mono text-[var(--text-color-primary)]"
                        style={row.color ? { color: row.color } : undefined}
                      >
                        {row.value}
                      </span>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
    </CwMarkdownCodeBlockFrame>
  )
}
