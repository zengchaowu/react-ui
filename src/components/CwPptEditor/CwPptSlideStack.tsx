import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react'
import { pptEditorBase } from '@zengchaowu/ui-shared/components/CwPptEditor/styles'
import { tokenSolidColors } from '@zengchaowu/ui-shared/assets/tokens/tokenSolidColors'
import type {
  CwPptBox,
  CwPptDeck,
} from '@zengchaowu/ui-shared/components/CwPptEditor/types'
import {
  createPptSlideStyleResolvers,
  slidePaintLayers,
  type PptSlideMetrics,
} from './pptSlideStyles'

/** 幻灯片槽位（虚拟滚动用） */
export interface PptSlideSlot {
  index: number
  top: number
  height: number
}

/** 幻灯片栈的展示态 */
export interface CwPptSlideStackProps {
  deck: CwPptDeck
  /** 当前需渲染的槽位（视口附近 + 选中页） */
  visibleSlots: PptSlideSlot[]
  selected: number
  selectedBox: string
  previewing: boolean
  metrics: PptSlideMetrics
  stackWidth: number
  stackHeight: number
  onSlideSelect: (index: number) => void
  onBoxPointerDown: (
    slideIndex: number,
    box: CwPptBox,
    event: ReactPointerEvent<HTMLDivElement>,
  ) => void
  onBoxInput: (box: CwPptBox, value: string) => void
}

/**
 * 幻灯片栈：按槽位绝对定位渲染视口附近的页，图片 / 形状框 / 线条三层按 z 排序。
 *
 * 只做渲染，所有几何计算来自 `createPptSlideStyleResolvers`。
 */
export default function CwPptSlideStack({
  deck,
  visibleSlots,
  selected,
  selectedBox,
  previewing,
  metrics,
  stackWidth,
  stackHeight,
  onSlideSelect,
  onBoxPointerDown,
  onBoxInput,
}: CwPptSlideStackProps) {
  const styles = createPptSlideStyleResolvers(metrics)
  const stackStyle: CSSProperties = {
    width: `${stackWidth}px`,
    height: `${stackHeight}px`,
  }

  return (
    <div className={pptEditorBase.stack} style={stackStyle}>
      {visibleSlots.map((slot) => {
        const slide = deck.slides[slot.index]
        return (
          <div
            key={slot.index}
            data-ppt-slide={slot.index}
            className={[
              pptEditorBase.slide,
              slot.index === selected ? pptEditorBase.slideSelected : '',
            ]
              .filter(Boolean)
              .join(' ')}
            style={styles.slideStyle(slide, slot)}
            onClick={() => onSlideSelect(slot.index)}
          >
            {slidePaintLayers(slide).map((layer) => {
              if (layer.kind === 'image') {
                return (
                  <img
                    key={`image-${layer.id}`}
                    className={styles.imageClass(layer.image)}
                    src={layer.image.dataUrl}
                    alt=""
                    style={styles.imageFrameStyle(layer.image)}
                  />
                )
              }
              if (layer.kind === 'box') {
                const box = layer.box
                return (
                  <div
                    key={`box-${layer.id}`}
                    className={[
                      pptEditorBase.box,
                      box.id === selectedBox ? pptEditorBase.boxSelected : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    style={styles.boxFrameStyle(box)}
                    onPointerDown={(event) => onBoxPointerDown(slot.index, box, event)}
                  >
                    {box.polygonPoints ? (
                      <svg
                        className="pointer-events-none absolute inset-0 h-full w-full"
                        viewBox="0 0 100 100"
                        preserveAspectRatio="none"
                      >
                        <polygon
                          points={box.polygonPoints}
                          fill={styles.boxPolygonFill(box)}
                          stroke={box.borderColor || 'none'}
                          strokeWidth={styles.boxSvgStrokeWidth(box)}
                          strokeOpacity={box.borderOpacity ?? 1}
                          strokeDasharray={styles.boxSvgStrokeDash(box)}
                          vectorEffect="non-scaling-stroke"
                        />
                      </svg>
                    ) : null}
                    {box.paragraphs?.length ? (
                      <div
                        className={pptEditorBase.boxInput}
                        style={styles.boxTextLayoutStyle(box)}
                      >
                        {box.paragraphs.map((para, paraIndex) => (
                          <p
                            key={paraIndex}
                            className={pptEditorBase.boxParagraph}
                            style={styles.paragraphBlockStyle(box, para)}
                          >
                            {para.runs?.length
                              ? para.runs.map((run, runIndex) => (
                                  <span key={runIndex} style={styles.runTextStyle(box, run)}>
                                    {run.text}
                                  </span>
                                ))
                              : para.text}
                          </p>
                        ))}
                      </div>
                    ) : !previewing ? (
                      <textarea
                        className={pptEditorBase.boxInput}
                        style={styles.boxTextSurfaceStyle(box)}
                        value={box.text}
                        onKeyDown={(event) => event.stopPropagation()}
                        onChange={(event) => onBoxInput(box, event.target.value)}
                      />
                    ) : (
                      <div
                        className={pptEditorBase.boxInput}
                        style={styles.boxTextSurfaceStyle(box)}
                      >
                        {box.text}
                      </div>
                    )}
                  </div>
                )
              }
              const line = layer.line
              const polyline = styles.linePolylineAttr(line)
              return (
                <div
                  key={`line-${layer.id}`}
                  className={pptEditorBase.line}
                  style={styles.lineFrameStyle(line)}
                >
                  <svg
                    className="h-full w-full overflow-visible"
                    viewBox="0 0 100 100"
                    preserveAspectRatio="none"
                  >
                    {polyline ? (
                      <polyline
                        points={polyline}
                        fill="none"
                        strokeLinecap="square"
                        strokeLinejoin="miter"
                        stroke={line.color || tokenSolidColors.docInk}
                        strokeOpacity={line.strokeOpacity ?? 1}
                        strokeWidth={styles.lineWidthPx(line)}
                        vectorEffect="non-scaling-stroke"
                      />
                    ) : (
                      <line
                        x1={styles.linePoint(line).x1}
                        y1={styles.linePoint(line).y1}
                        x2={styles.linePoint(line).x2}
                        y2={styles.linePoint(line).y2}
                        stroke={line.color || tokenSolidColors.docInk}
                        strokeOpacity={line.strokeOpacity ?? 1}
                        strokeWidth={styles.lineWidthPx(line)}
                        vectorEffect="non-scaling-stroke"
                      />
                    )}
                  </svg>
                </div>
              )
            })}
          </div>
        )
      })}
    </div>
  )
}