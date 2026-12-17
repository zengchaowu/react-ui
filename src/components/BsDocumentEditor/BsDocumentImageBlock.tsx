import { useRef, useState } from 'react'
import type { ChangeEvent, MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from 'react'
import {
  clampWorkDocImageWidth,
  resolveWorkDocImageResizeOffset,
} from '@zengchaowu/shared/functions/work/clampWorkDocImageWidth'
import { resolveWorkDocImageBox } from '@zengchaowu/shared/functions/work/resolveWorkDocImageBox'
import { docBlockEndPoint, docBlockStartPoint } from '@zengchaowu/shared/functions/editor/doc/docPoint'
import { getDocNode } from '@zengchaowu/shared/functions/editor/doc/docTree'
import type { DocNode } from '@zengchaowu/shared/functions/editor/doc/docTypes'
import { downloadInBrowserResolved } from '@zengchaowu/shared/functions/download/downloadInBrowserResolved'
import { createBrowserDownloadDepsFromGlobalThis } from '@zengchaowu/shared/functions/download/createBrowserDownloadDepsFromGlobalThis'
import { CwDropdown } from '../CwDropdown/CwDropdown'
import { CwIcon } from '../CwIcon/CwIcon'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'
import { useBsDocumentEditorContext } from './context'
import { docPathKey } from './useDocEditorDom'

export interface BsDocumentImageBlockProps {
  node: DocNode
  /** 图片节点在文档里的路径 */
  path: number[]
  /** 行内图片：跟随文字排版，不独占一行 */
  inline?: boolean
  /** 行内图片在块内的字符偏移 */
  atomStart?: number
  selected?: boolean
}

const toolbarBtn =
  'inline-flex h-7 w-7 items-center justify-center rounded border-0 bg-transparent text-[var(--text-color-primary)] transition-colors hover:bg-[var(--bg-color-component-hover)]'
const toolbarDivider = 'mx-0.5 h-4 w-px shrink-0 bg-[var(--border-color)]'
const handleClass =
  'absolute z-[var(--z-index-float)] h-3 w-3 rounded-full border-2 border-[var(--brand-color-6)] bg-[var(--bg-color-container)]'

/**
 * 文档图片：既可以是顶层图片块，也可以是段落文字之间的行内图片。
 *
 * 选中后显示浮动工具条（下载 / 替换 / 对齐 / 删除）与四角缩放手柄；
 * 尺寸换算与裁剪规则在 shared 的 `resolveWorkDocImageBox` / `clampWorkDocImageWidth`，
 * 这里只负责测量、拖动与把结果写回节点属性。
 */
export function BsDocumentImageBlock({
  node,
  path,
  inline = false,
  atomStart = 0,
  selected = false,
}: BsDocumentImageBlockProps) {
  const { controller, state, readonly, uploadImage } = useBsDocumentEditorContext()
  const t = useCommonDocEditorText()

  const imgRef = useRef<HTMLImageElement | null>(null)
  const fileRef = useRef<HTMLInputElement | null>(null)
  const [dragWidth, setDragWidth] = useState<number | null>(null)
  const [dragOffset, setDragOffset] = useState(0)
  const [natural, setNatural] = useState({ width: 0, height: 0 })
  const [containerWidth, setContainerWidth] = useState(0)
  const [alignMenuOpen, setAlignMenuOpen] = useState(false)
  const resizeRef = useRef({
    pointerId: null as number | null,
    startX: 0,
    startWidth: 0,
    startOffset: 0,
    direction: 1 as 1 | -1,
  })

  const src = (node.attrs?.src as string | null) ?? ''
  const alt = (node.attrs?.alt as string | null) ?? ''
  const rawWidth = node.attrs?.width
  const nodeWidth = typeof rawWidth === 'number' && rawWidth > 0 ? rawWidth : null
  let rawAlign: unknown
  if (inline) {
    // 行内图片的对齐由所在文本块的 textAlign 决定（与顶部工具栏一致）
    const blockPath = path.slice(0, -1)
    const block = blockPath.length ? getDocNode(state.doc, blockPath) : null
    rawAlign = block?.attrs?.textAlign
  } else {
    // 顶层图片块：优先 textAlign（顶部工具栏写入），兼容图片自身的 align 属性
    rawAlign = node.attrs?.textAlign ?? node.attrs?.align
  }
  const align: 'left' | 'center' | 'right' =
    rawAlign === 'center' || rawAlign === 'right' ? rawAlign : 'left'
  const displayWidth = dragWidth ?? nodeWidth
  const rawOffsetX = node.attrs?.offsetX
  const nodeOffsetX =
    typeof rawOffsetX === 'number' && Number.isFinite(rawOffsetX) ? rawOffsetX : 0
  const displayOffset = dragWidth != null ? dragOffset : nodeOffsetX

  /** 展示宽高：按原图比例换算，并受正文栏宽度约束 */
  const box = resolveWorkDocImageBox({
    width: displayWidth,
    naturalWidth: natural.width,
    naturalHeight: natural.height,
    containerWidth,
    minHeight: 24,
  })

  /** 可用宽度应取排版容器宽度：行内图片在 atom 包裹层里，不能量它自己的宽度 */
  function resolveContainerWidth(): number {
    const host = imgRef.current?.closest<HTMLElement>('[data-doc-image]')
    if (!host) return containerWidth
    const inlineBlock = host
      .closest<HTMLElement>('[data-doc-atom]')
      ?.closest<HTMLElement>('[data-doc-path]')
    const parent = inlineBlock ?? host.parentElement
    return parent instanceof HTMLElement && parent.clientWidth
      ? parent.clientWidth
      : containerWidth
  }

  function measure() {
    const img = imgRef.current
    if (!img) return
    if (!natural.width && img.naturalWidth) {
      setNatural({ width: img.naturalWidth, height: img.naturalHeight })
    }
    const nextWidth = resolveContainerWidth()
    if (nextWidth && nextWidth !== containerWidth) setContainerWidth(nextWidth)
  }

  const wrapperStyle: Record<string, string> = {}
  if (box.width) wrapperStyle.width = `${box.width}px`
  if (displayOffset) wrapperStyle.transform = `translateX(${Math.round(displayOffset)}px)`
  if (inline) {
    wrapperStyle.verticalAlign = 'bottom'
    wrapperStyle.display = 'inline-block'
    wrapperStyle.maxWidth = 'calc(100% - 4px)'
  } else {
    wrapperStyle.display = 'block'
    if (align === 'center') {
      wrapperStyle.marginLeft = 'auto'
      wrapperStyle.marginRight = 'auto'
    } else if (align === 'right') {
      wrapperStyle.marginLeft = 'auto'
      wrapperStyle.marginRight = '0'
    } else {
      wrapperStyle.marginLeft = '0'
      wrapperStyle.marginRight = 'auto'
    }
  }

  /** 写回节点属性：走控制器，标脏与协同同步由宿主负责 */
  function updateAttrs(attrs: Record<string, unknown>) {
    controller.execute({ type: 'setNodeAttrs', path, attrs })
  }

  /** 把选区设成「整块 / 整个行内 atom」 */
  function selectRange() {
    if (inline) {
      const blockPath = path.slice(0, -1)
      const offset = atomStart
      controller.execute({
        type: 'setSelection',
        selection: {
          anchor: blockPath.length ? { path: blockPath, offset } : { path, offset: 0 },
          head: blockPath.length ? { path: blockPath, offset: offset + 1 } : { path, offset: 1 },
        },
      })
      return
    }
    controller.execute({
      type: 'setSelection',
      selection: {
        anchor: docBlockStartPoint(path),
        head: docBlockEndPoint(state.doc, path),
      },
    })
  }

  function selectSelf(event: ReactMouseEvent<HTMLElement>) {
    if (readonly) return
    event.preventDefault()
    event.stopPropagation()
    selectRange()
  }

  function setAlign(next: 'left' | 'center' | 'right') {
    if (inline) {
      // 行内图片改所在文本块的对齐方式，和顶部工具栏走同一份属性
      const blockPath = path.slice(0, -1)
      if (!blockPath.length) return
      controller.execute({
        type: 'setNodeAttrs',
        path: blockPath,
        attrs: { textAlign: next === 'left' ? null : next },
      })
      updateAttrs({ offsetX: null })
      return
    }
    // 切换对齐回到按对齐方式排版，清掉拖拽留下的水平偏移
    updateAttrs({
      align: next === 'left' ? null : next,
      textAlign: next === 'left' ? null : next,
      offsetX: null,
    })
  }

  function removeImage() {
    selectRange()
    controller.execute({ type: 'backspace' })
  }

  async function downloadImage() {
    if (!src) return
    await downloadInBrowserResolved(
      { url: src, filename: alt || 'image' },
      createBrowserDownloadDepsFromGlobalThis(),
    )
  }

  async function onReplaceFile(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target
    const file = input.files?.[0]
    input.value = ''
    if (!file || !uploadImage) return
    try {
      const result = await uploadImage(file)
      updateAttrs({ src: result.publicUrl, alt: file.name })
    } catch (error) {
      console.warn('[bs-document-image] replace failed', error)
    }
  }

  /** 拖拽过程中把当前宽度与水平位移写进本地 state，松手时才写回节点属性 */
  function onResizeMove(event: ReactPointerEvent<HTMLSpanElement>) {
    const session = resizeRef.current
    if (event.pointerId !== session.pointerId) return
    const rawDelta = event.clientX - session.startX
    // 居中图片：宽度按指针位移的 2 倍变化，左右两边各伸缩一半，拖动边贴住指针且始终保持居中
    const deltaX = align === 'center' ? rawDelta * 2 : rawDelta
    const nextWidth = clampWorkDocImageWidth(
      session.startWidth,
      deltaX,
      session.direction,
      resolveContainerWidth(),
    )
    setDragWidth(nextWidth)
    // 被拖的角始终贴住指针：按对齐方式算平移，拖左边时锚定右边缘
    setDragOffset(
      align === 'center'
        ? 0
        : resolveWorkDocImageResizeOffset(
            align,
            session.direction,
            session.startWidth,
            nextWidth,
            session.startOffset,
          ),
    )
  }

  function stopResize(event: ReactPointerEvent<HTMLSpanElement>) {
    const session = resizeRef.current
    if (event.pointerId !== session.pointerId) return
    const handle = event.currentTarget
    if (handle.hasPointerCapture(event.pointerId)) handle.releasePointerCapture(event.pointerId)
    const rawDelta = event.clientX - session.startX
    const deltaX = align === 'center' ? rawDelta * 2 : rawDelta
    const nextWidth = clampWorkDocImageWidth(
      session.startWidth,
      deltaX,
      session.direction,
      resolveContainerWidth(),
    )
    // 只持久化宽度：松手后回到原对齐方式（左 / 居中 / 右），不保留拖拽时的临时水平偏移
    updateAttrs({ width: nextWidth, offsetX: null })
    session.pointerId = null
    setDragWidth(null)
    setDragOffset(0)
  }

  function startResize(event: ReactPointerEvent<HTMLSpanElement>, corner: 'nw' | 'ne' | 'sw' | 'se') {
    if (readonly) return
    const img = imgRef.current
    if (!img) return
    event.preventDefault()
    event.stopPropagation()
    resizeRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startWidth: img.getBoundingClientRect().width,
      startOffset: nodeOffsetX,
      direction: corner.includes('w') ? -1 : 1,
    }
    setDragWidth(Math.round(resizeRef.current.startWidth))
    setDragOffset(nodeOffsetX)
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const alignItems = [
    { value: 'left', label: t('commonDocEditor.imageAlignLeft'), selected: align === 'left' },
    { value: 'center', label: t('commonDocEditor.imageAlignCenter'), selected: align === 'center' },
    { value: 'right', label: t('commonDocEditor.imageAlignRight'), selected: align === 'right' },
  ]

  return (
    <span
      data-doc-image=""
      className={[
        'bs-doc-image relative inline-block max-w-full align-bottom',
        inline ? '' : 'block',
        selected && !readonly ? 'bs-doc-image-selected' : '',
      ].join(' ')}
      style={wrapperStyle}
      data-doc-path={inline ? undefined : docPathKey(path)}
      contentEditable={inline ? false : undefined}
    >
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        className="block h-auto max-w-full select-none"
        draggable={false}
        style={{ width: '100%' }}
        onLoad={measure}
        onClick={selectSelf}
      />

      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onReplaceFile} />

      {selected && !readonly ? (
        <span
          className="absolute left-1/2 top-[-44px] flex -translate-x-1/2 items-center gap-0.5 whitespace-nowrap rounded-lg border border-[var(--border-color)] bg-[var(--bg-color-container)] px-1.5 py-1 ![box-shadow:var(--shadow-2)]"
          onMouseDown={(event) => event.preventDefault()}
        >
          <button
            type="button"
            className={toolbarBtn}
            title={t('commonDocEditor.imageDownload')}
            aria-label={t('commonDocEditor.imageDownload')}
            onClick={(event) => {
              event.stopPropagation()
              void downloadImage()
            }}
          >
            <CwIcon name="common--action--download-line" prefix="icon" size={1} />
          </button>
          <span className={toolbarDivider} />
          <CwDropdown
            open={alignMenuOpen}
            onOpenChange={setAlignMenuOpen}
            items={alignItems}
            size="small"
            showSelectedCheck
            onSelect={(value) => {
              if (value === 'left' || value === 'center' || value === 'right') setAlign(value)
            }}
            triggerSlot={({ open, toggle, menuId }) => (
              <button
                type="button"
                className={`${toolbarBtn} w-auto gap-0.5 px-1`}
                aria-label={t('commonDocEditor.imageAlign')}
                aria-haspopup="menu"
                aria-expanded={open}
                aria-controls={menuId}
                onClick={(event) => {
                  event.stopPropagation()
                  toggle()
                }}
              >
                <CwIcon name={`common--doc--align-${align}-line`} prefix="icon" size={1} />
                <CwIcon
                  name="common--dir--arrow-down-line"
                  prefix="icon"
                  size={0.75}
                  className={open ? 'rotate-180' : ''}
                />
              </button>
            )}
          />
          <span className={toolbarDivider} />
          <button
            type="button"
            className={toolbarBtn}
            title={t('commonDocEditor.imageReplace')}
            aria-label={t('commonDocEditor.imageReplace')}
            onClick={(event) => {
              event.stopPropagation()
              fileRef.current?.click()
            }}
          >
            <CwIcon name="common--design--image-line" prefix="icon" size={1} />
          </button>
          <button
            type="button"
            className={toolbarBtn}
            title={t('commonDocEditor.imageDelete')}
            aria-label={t('commonDocEditor.imageDelete')}
            onClick={(event) => {
              event.stopPropagation()
              removeImage()
            }}
          >
            <CwIcon name="common--action--trash-line" prefix="icon" size={1} />
          </button>
        </span>
      ) : null}

      {selected && !readonly ? (
        <>
          <span
            className={`${handleClass} -left-1.5 -top-1.5 cursor-nwse-resize`}
            onPointerDown={(event) => startResize(event, 'nw')}
            onPointerMove={onResizeMove}
            onPointerUp={stopResize}
            onPointerCancel={stopResize}
          />
          <span
            className={`${handleClass} -right-1.5 -top-1.5 cursor-nesw-resize`}
            onPointerDown={(event) => startResize(event, 'ne')}
            onPointerMove={onResizeMove}
            onPointerUp={stopResize}
            onPointerCancel={stopResize}
          />
          <span
            className={`${handleClass} -bottom-1.5 -left-1.5 cursor-nesw-resize`}
            onPointerDown={(event) => startResize(event, 'sw')}
            onPointerMove={onResizeMove}
            onPointerUp={stopResize}
            onPointerCancel={stopResize}
          />
          <span
            className={`${handleClass} -bottom-1.5 -right-1.5 cursor-nwse-resize`}
            onPointerDown={(event) => startResize(event, 'se')}
            onPointerMove={onResizeMove}
            onPointerUp={stopResize}
            onPointerCancel={stopResize}
          />
        </>
      ) : null}

      {/* 块级图片右侧的光标槽：模型偏移 1 映射到这里，右侧交互区点击后光标显示在图片右边 */}
      {!inline ? (
        <span data-doc-block-caret className="bs-doc-block-caret" aria-hidden="true">
          {'\u200B'}
        </span>
      ) : null}
    </span>
  )
}

export default BsDocumentImageBlock
