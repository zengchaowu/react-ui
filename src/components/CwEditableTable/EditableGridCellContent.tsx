import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from 'react'
import { editableTableBase } from '@zengchaowu/ui-shared/components/CwEditableTable/styles'
import type {
  CwEditableCellBlock,
  CwEditableCellImageBlock,
} from '@zengchaowu/ui-shared/components/CwEditableTable/types'
import {
  blocksHaveImage,
  resolveCellImageWidth,
} from '@zengchaowu/shared/functions/editable-table/editableTableCellContent'

export interface EditableGridCellContentProps {
  /** 内容块（含图片时才启用块布局） */
  blocks?: CwEditableCellBlock[]
  /** 纯文本内容：没有图片块时用它 */
  text?: string
  placeholder?: string
  align?: 'left' | 'center' | 'right'
  /** 文字样式：颜色 / 字号 / 粗斜体等由单元格样式对象派生 */
  textCss?: CSSProperties
  /** 是否可编辑图片块（删除按钮 / 改宽手柄），只读与预览时关闭 */
  editable?: boolean
  /** 删除按钮的无障碍文案 */
  removeLabel?: string
  /** 改宽手柄的无障碍文案 */
  resizeLabel?: string
  /** 删除某一张图片：只报块下标，坐标由单元格补齐 */
  onRemoveBlock?: (index: number) => void
  /** 拖动结束后的最终宽度比例：0.1–1，1 表示铺满 */
  onResizeBlock?: (index: number, width: number) => void
}

/** 图片块宽度比例：缺省表示铺满整格 */
function imageRatio(block: CwEditableCellImageBlock): number {
  const ratio = block.width
  return typeof ratio === 'number' && ratio > 0 ? ratio : 1
}

/**
 * 单元格内容：普通格、合并格共用一套渲染。
 *
 * 没有图片块时保持原来的纯文本路径；出现图片块时切到块布局，
 * 文字与图片按顺序纵向排列，同格多图也是这条路。
 * 可编辑时每个图片块右上角带删除按钮、右下角带拖拽改宽的手柄。
 */
export function EditableGridCellContent({
  blocks = [],
  text = '',
  placeholder = '',
  align = 'left',
  textCss,
  editable = false,
  removeLabel = '',
  resizeLabel = '',
  onRemoveBlock,
  onResizeBlock,
}: EditableGridCellContentProps) {
  const alignClass = align === 'right'
    ? editableTableBase.cellTextRight
    : align === 'center' ? editableTableBase.cellTextCenter : ''

  function handleRemove(event: ReactMouseEvent<HTMLButtonElement>, index: number) {
    event.stopPropagation()
    onRemoveBlock?.(index)
  }

  /**
   * 拖动中的图片只在本组件预览宽度，松手时才发一次事件：
   * 每次 pointermove 都发布新工作簿会把整张表重画，且塞满撤销栈。
   */
  const [dragIndex, setDragIndex] = useState(-1)
  const [dragWidth, setDragWidth] = useState(1)
  const dragRef = useRef({ startX: 0, startRatio: 1, containerWidth: 0, width: 1 })

  useEffect(() => {
    if (dragIndex < 0) return
    function handleMove(event: PointerEvent) {
      const next = resolveCellImageWidth(
        dragRef.current.startRatio,
        event.clientX - dragRef.current.startX,
        dragRef.current.containerWidth,
      )
      dragRef.current.width = next
      setDragWidth(next)
    }
    function handleEnd() {
      setDragIndex(-1)
      onResizeBlock?.(dragIndex, dragRef.current.width)
    }
    window.addEventListener('pointermove', handleMove)
    window.addEventListener('pointerup', handleEnd)
    window.addEventListener('pointercancel', handleEnd)
    return () => {
      window.removeEventListener('pointermove', handleMove)
      window.removeEventListener('pointerup', handleEnd)
      window.removeEventListener('pointercancel', handleEnd)
    }
    // 手柄文案 / 回调变化不应重置进行中的拖动，只在拖动开始时挂监听
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dragIndex])

  function handleResizeDown(
    event: ReactPointerEvent<HTMLSpanElement>,
    index: number,
    block: CwEditableCellImageBlock,
  ) {
    const box = event.currentTarget.parentElement
    const container = box?.parentElement
    if (!box || !container) return
    const containerWidth = container.getBoundingClientRect().width
    // 起点按图片当前实际宽度换算：缺省宽度时图片按原始尺寸显示，不能按「满宽」起算
    const boxWidth = box.getBoundingClientRect().width
    const ratio = containerWidth > 0 ? boxWidth / containerWidth : imageRatio(block)
    dragRef.current = {
      startX: event.clientX,
      startRatio: ratio,
      containerWidth,
      width: ratio,
    }
    setDragWidth(ratio)
    setDragIndex(index)
  }

  function boxStyle(index: number, block: CwEditableCellImageBlock): CSSProperties | undefined {
    // 缺省宽度表示按图片原始尺寸显示，不给内联宽度
    const explicit = dragIndex === index ? dragWidth : block.width
    return explicit == null ? undefined : { width: `${explicit * 100}%` }
  }

  if (blocksHaveImage(blocks)) {
    return (
      <span className={editableTableBase.cellRich}>
        {blocks.map((block, index) => (block.type === 'image' ? (
          <span key={index} className={editableTableBase.cellBlockImage}>
            <span className={editableTableBase.cellBlockImageBox} style={boxStyle(index, block)}>
              <img
                src={block.src}
                alt={block.alt ?? ''}
                className={editableTableBase.cellBlockImageImg}
                title={block.alt || undefined}
                draggable={false}
              />
              {editable ? (
                <button
                  type="button"
                  className={editableTableBase.cellBlockRemove}
                  title={removeLabel}
                  aria-label={removeLabel}
                  onClick={(event) => handleRemove(event, index)}
                  onDoubleClick={(event) => event.stopPropagation()}
                  onPointerDown={(event) => event.stopPropagation()}
                >
                  <svg
                    viewBox="0 0 12 12"
                    className={editableTableBase.cellBlockRemoveIcon}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.6}
                    strokeLinecap="round"
                    aria-hidden="true"
                  >
                    <path d="M2.5 2.5l7 7M9.5 2.5l-7 7" />
                  </svg>
                </button>
              ) : null}
              {editable ? (
                <span
                  className={editableTableBase.cellBlockResize}
                  title={resizeLabel}
                  onClick={(event) => event.stopPropagation()}
                  onDoubleClick={(event) => event.stopPropagation()}
                  onPointerDown={(event) => {
                    event.stopPropagation()
                    event.preventDefault()
                    handleResizeDown(event, index, block)
                  }}
                />
              ) : null}
            </span>
          </span>
        ) : (
          <span
            key={index}
            className={[editableTableBase.cellBlockText, alignClass].filter(Boolean).join(' ')}
            style={textCss}
          >
            {block.text}
          </span>
        )))}
      </span>
    )
  }

  return (
    <span
      className={[editableTableBase.cellSpill, alignClass].filter(Boolean).join(' ')}
      style={textCss}
    >
      {text || placeholder}
    </span>
  )
}

export default EditableGridCellContent
