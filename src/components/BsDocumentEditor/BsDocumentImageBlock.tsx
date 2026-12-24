import { Fragment, useEffect, useRef, useState } from 'react'
import type { ChangeEvent, MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from 'react'
import { downloadInBrowserResolved } from '@zengchaowu/shared/functions/download/downloadInBrowserResolved'
import { createBrowserDownloadDepsFromGlobalThis } from '@zengchaowu/shared/functions/download/createBrowserDownloadDepsFromGlobalThis'
import { CW_GLASS_FROSTED_MENU_CHROME_CLASS } from '@zengchaowu/ui-shared/components/CwContextMenu/styles'
import {
  createDocImageAlignCommands,
  createDocImageReplaceAttrs,
  createDocImageResizeAttrs,
  readDocImageFileNaturalSize,
  readDocImageNaturalSize,
  readDocImageNodeNaturalSize,
  readDocImageNodeView,
  writeDocImageNaturalSize,
  resolveDocImageContainerWidth,
  resolveDocImageDisplayBox,
  resolveDocImageNaturalSize,
  resolveDocImageResizeStep,
  resolveDocImageSelection,
  resolveDocImageWrapperStyle,
  isDocImageSelectionOnly,
} from '@zengchaowu/ui-shared/components/BsDocumentEditor/image/docImageBlock'
import type { DocNode } from '@zengchaowu/shared/functions/editor/doc/docTypes'
import { CwDropdown } from '../CwDropdown/CwDropdown'
import { CwIcon } from '../CwIcon/CwIcon'
import { DocGlyphIcon } from './DocGlyphIcon'
import type { DocGlyphIconName } from '@zengchaowu/ui-shared/components/BsDocumentEditor/docGlyphIcons'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'
import { useBsDocumentEditorContext } from './context'
import { docPathKey } from '@zengchaowu/ui-shared/components/BsDocumentEditor/dom/docDomMapping'
import type { DocImageAlign } from '@zengchaowu/ui-shared/components/BsDocumentEditor/image/docImageBlock'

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
  'inline-flex h-7 w-7 items-center justify-center rounded border-0 bg-transparent text-[var(--text-color-primary)] transition-colors hover:bg-[var(--bg-color-component-hover)] disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent'
const toolbarDivider = 'mx-0.5 h-4 w-px shrink-0 bg-[var(--border-color)]'
const handleClass =
  'absolute z-[var(--z-index-float)] h-3 w-3 rounded-full border-2 border-[var(--brand-color-6)] bg-[var(--bg-color-container)]'

/** 选中工具条的一条：没有实现的能力先置灰（与参考稿的禁用态一致） */
interface DocImageToolbarItem {
  id: string
  icon: DocGlyphIconName
  label: string
  disabled?: boolean
}

/**
 * 文档图片：既可以是顶层图片块，也可以是段落文字之间的行内图片。
 *
 * 选中后显示浮动工具条（提取文字 / 下载 / 样式 / 尺寸 / 裁剪 / 图注 / 链接 /
 * 旋转 / 对齐 / 替换 / 评论，暂未实现的能力置灰）与四角缩放手柄；
 * 节点状态换算、尺寸与缩放位移、对齐写回、点选选区全部来自
 * `@zengchaowu/ui-shared` 的 `image/docImageBlock`，这里只做测量与事件绑定。
 */
export function BsDocumentImageBlock({
  node,
  path,
  inline = false,
  atomStart = 0,
  selected = false,
}: BsDocumentImageBlockProps) {
  const { controller, state, readonly, selecting, uploadImage } = useBsDocumentEditorContext()
  const t = useCommonDocEditorText()

  const imgRef = useRef<HTMLImageElement | null>(null)
  const fileRef = useRef<HTMLInputElement | null>(null)
  /** 拖拽中的临时宽度与位移；松手时才写回节点属性 */
  const [dragWidth, setDragWidth] = useState<number | null>(null)
  const [dragOffset, setDragOffset] = useState(0)
  const view = readDocImageNodeView({ node, path, doc: state.doc, inline })
  const [natural, setNatural] = useState(
    () => readDocImageNodeNaturalSize(node) ?? readDocImageNaturalSize(view.src) ?? { width: 0, height: 0 },
  )
  const [containerWidth, setContainerWidth] = useState(0)
  const [alignMenuOpen, setAlignMenuOpen] = useState(false)
  /** 只有点选图片本身（选区恰好覆盖这张图片）才显示手柄与上方工具条；拖选包含图片时只留高亮边框 */
  const showControls = selected && !readonly && !selecting && isDocImageSelectionOnly({
    doc: state.doc,
    selection: state.selection,
    path,
    inline,
    atomStart,
  })
  const resizeRef = useRef({
    pointerId: null as number | null,
    startX: 0,
    startWidth: 0,
    startOffset: 0,
    direction: 1 as 1 | -1,
  })

  const persistedNatural = readDocImageNodeNaturalSize(node)
  useEffect(() => {
    const next = persistedNatural ?? readDocImageNaturalSize(view.src) ?? { width: 0, height: 0 }
    setNatural((previous) =>
      previous.width === next.width && previous.height === next.height ? previous : next,
    )
  }, [persistedNatural?.width, persistedNatural?.height, view.src])

  /** 展示宽高：按原图比例换算，并受正文栏宽度约束 */
  const box = resolveDocImageDisplayBox({
    width: dragWidth ?? view.width,
    naturalWidth: natural.width,
    naturalHeight: natural.height,
    containerWidth,
  })

  const wrapperStyle = {
    ...resolveDocImageWrapperStyle({
      width: box.width,
      offsetX: dragWidth != null ? dragOffset : view.offsetX,
      inline,
      align: view.align,
    }),
    // 已知原图尺寸时用 aspect-ratio 预留高度：重挂时图片还没 load 也不会先塌成占位高度
    ...(natural.width > 0 && natural.height > 0
      ? { aspectRatio: `${box.width} / ${box.height}` }
      : {}),
  }

  function measure() {
    const img = imgRef.current
    if (!img) return
    const nextNatural = resolveDocImageNaturalSize(img, natural)
    if (nextNatural !== natural) setNatural(nextNatural)
    writeDocImageNaturalSize(view.src, nextNatural)
    const nextWidth = resolveDocImageContainerWidth(img.closest('[data-doc-image]'), containerWidth)
    if (nextWidth && nextWidth !== containerWidth) setContainerWidth(nextWidth)
  }

  useEffect(() => {
    // 命中浏览器缓存时 load 可能已在挂载前完成，挂载后补测一次
    measure()
  }, [])

  /** 写回节点属性：走控制器，标脏与协同同步由宿主负责 */
  function updateAttrs(attrs: Record<string, unknown>) {
    controller.execute({ type: 'setNodeAttrs', path, attrs })
  }

  /** 把选区设成「整块 / 整个行内 atom」 */
  function selectRange() {
    controller.execute({
      type: 'setSelection',
      selection: resolveDocImageSelection({ doc: state.doc, path, inline, atomStart }),
    })
  }

  function selectSelf(event: ReactMouseEvent<HTMLElement>) {
    if (readonly) return
    event.preventDefault()
    event.stopPropagation()
    selectRange()
  }

  function setAlign(next: DocImageAlign) {
    for (const command of createDocImageAlignCommands(next, { path, inline })) {
      controller.execute(command)
    }
  }

  async function downloadImage() {
    if (!view.src) return
    await downloadInBrowserResolved(
      { url: view.src, filename: view.alt || 'image' },
      createBrowserDownloadDepsFromGlobalThis(),
    )
  }

  async function onReplaceFile(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target
    const file = input.files?.[0]
    input.value = ''
    if (!file || !uploadImage) return
    try {
      const [result, natural] = await Promise.all([uploadImage(file), readDocImageFileNaturalSize(file)])
      updateAttrs(createDocImageReplaceAttrs(result, file, natural))
    } catch (error) {
      console.warn('[bs-document-image] replace failed', error)
    }
  }

  /** 拖拽过程中把当前宽度与水平位移写进本地 state，松手时才写回节点属性 */
  function resolveStep(event: ReactPointerEvent<HTMLSpanElement>) {
    const session = resizeRef.current
    return resolveDocImageResizeStep({
      align: view.align,
      direction: session.direction,
      startWidth: session.startWidth,
      startOffset: session.startOffset,
      startX: session.startX,
      clientX: event.clientX,
      containerWidth: resolveDocImageContainerWidth(
        imgRef.current?.closest('[data-doc-image]') ?? null,
        containerWidth,
      ),
    })
  }

  function onResizeMove(event: ReactPointerEvent<HTMLSpanElement>) {
    if (event.pointerId !== resizeRef.current.pointerId) return
    const step = resolveStep(event)
    setDragWidth(step.width)
    setDragOffset(step.offsetX)
  }

  function stopResize(event: ReactPointerEvent<HTMLSpanElement>) {
    const session = resizeRef.current
    if (event.pointerId !== session.pointerId) return
    const handle = event.currentTarget
    if (handle.hasPointerCapture(event.pointerId)) handle.releasePointerCapture(event.pointerId)
    updateAttrs(createDocImageResizeAttrs(resolveStep(event).width))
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
      startOffset: view.offsetX,
      direction: corner.includes('w') ? -1 : 1,
    }
    setDragWidth(Math.round(resizeRef.current.startWidth))
    setDragOffset(view.offsetX)
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const alignItems = [
    { value: 'left', label: t('commonDocEditor.imageAlignLeft'), selected: view.align === 'left' },
    { value: 'center', label: t('commonDocEditor.imageAlignCenter'), selected: view.align === 'center' },
    { value: 'right', label: t('commonDocEditor.imageAlignRight'), selected: view.align === 'right' },
  ]

  /**
   * 图片选中工具条：分组顺序与参考稿一致。
   *
   * 依次是「提取文字 / 下载」「样式 / 尺寸 / 裁剪」「图注 / 链接」
   * 「旋转 / 对齐」「替换 / 评论」；除下载、对齐、替换外均置灰。
   */
  const toolbarGroups: DocImageToolbarItem[][] = [
    [
      { id: 'ocr', icon: 'image-ocr', label: t('commonDocEditor.imageOcr'), disabled: true },
      { id: 'download', icon: 'image-download', label: t('commonDocEditor.imageDownload') },
    ],
    [
      { id: 'style', icon: 'image-style', label: t('commonDocEditor.imageStyle'), disabled: true },
      { id: 'size', icon: 'image-size', label: t('commonDocEditor.imageSize'), disabled: true },
      { id: 'crop', icon: 'image-crop', label: t('commonDocEditor.imageCrop'), disabled: true },
    ],
    [
      { id: 'caption', icon: 'paragraph', label: t('commonDocEditor.imageCaption'), disabled: true },
      { id: 'link', icon: 'image-link', label: t('commonDocEditor.imageLink'), disabled: true },
    ],
    [
      { id: 'rotate', icon: 'image-rotate', label: t('commonDocEditor.imageRotateLeft'), disabled: true },
    ],
    [
      { id: 'replace', icon: 'image-replace', label: t('commonDocEditor.imageReplace') },
      { id: 'comment', icon: 'image-comment', label: t('commonDocEditor.imageComment'), disabled: true },
    ],
  ]

  /** 对齐按钮图标跟着当前对齐方式变化 */
  const alignGlyph: DocGlyphIconName =
    view.align === 'center' ? 'align-center' : view.align === 'right' ? 'align-right' : 'align-left'

  function onToolbarItem(id: string) {
    if (id === 'download') void downloadImage()
    else if (id === 'replace') fileRef.current?.click()
  }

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
        src={view.src}
        alt={view.alt}
        className="block h-auto max-w-full select-none"
        draggable={false}
        style={{ width: '100%' }}
        onLoad={measure}
        onClick={selectSelf}
      />

      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onReplaceFile} />

      {showControls ? (
        <span
          data-role="selection-bar"
          data-selectionbar-target="image"
          data-selectionbar-type="collapsed"
          className={`${CW_GLASS_FROSTED_MENU_CHROME_CLASS} absolute left-1/2 top-[-44px] flex -translate-x-1/2 items-center gap-0.5 whitespace-nowrap px-1 py-0.5 ![box-shadow:var(--shadow-2)]`}
          onMouseDown={(event) => event.preventDefault()}
        >
          {toolbarGroups.map((group, index) => (
            <Fragment key={index}>
              {index > 0 ? <span className={toolbarDivider} /> : null}
              {group.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={toolbarBtn}
                  title={item.label}
                  aria-label={item.label}
                  aria-disabled={item.disabled ? 'true' : undefined}
                  disabled={item.disabled}
                  data-role={`imageInlineToolbar-${item.id}`}
                  onClick={(event) => {
                    event.stopPropagation()
                    onToolbarItem(item.id)
                  }}
                >
                  <DocGlyphIcon name={item.icon} />
                </button>
              ))}
              {/* 对齐：可展开的对齐方式下拉，图标跟随当前对齐 */}
              {index === 3 ? (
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
                      title={t('commonDocEditor.imageAlign')}
                      aria-label={t('commonDocEditor.imageAlign')}
                      aria-haspopup="menu"
                      aria-expanded={open}
                      aria-controls={menuId}
                      data-role="alignSelect"
                      onClick={(event) => {
                        event.stopPropagation()
                        toggle()
                      }}
                    >
                      <DocGlyphIcon name={alignGlyph} />
                      <CwIcon
                        name="common--dir--arrow-down-line"
                        prefix="icon"
                        size={0.75}
                        className={open ? 'rotate-180' : ''}
                      />
                    </button>
                  )}
                />
              ) : null}
            </Fragment>
          ))}
        </span>
      ) : null}

      {showControls ? (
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
