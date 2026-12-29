import { Fragment, useEffect, useRef, useState } from 'react'
import type { ChangeEvent, MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from 'react'
import { downloadInBrowserResolved } from '@zengchaowu/shared/functions/download/downloadInBrowserResolved'
import { createBrowserDownloadDepsFromGlobalThis } from '@zengchaowu/shared/functions/download/createBrowserDownloadDepsFromGlobalThis'
import { CW_GLASS_FROSTED_MENU_CHROME_CLASS, CW_GLASS_FROSTED_MENU_ITEM_CLASS, CW_GLASS_FROSTED_MENU_ITEM_HOVER_CLASS, CW_GLASS_FROSTED_MENU_ITEM_SELECTED_CLASS } from '@zengchaowu/ui-shared/components/CwContextMenu/styles'
import type { PopupPluginFunction, VirtualElement } from '@zengchaowu/ui-shared/components/CwPopup/types/state'
import { createDimensions } from '@zengchaowu/ui-shared/components/CwPopup/plugins/dimensions'
import { createFlip } from '@zengchaowu/ui-shared/components/CwPopup/plugins/flip'
import { createPosition } from '@zengchaowu/ui-shared/components/CwPopup/plugins/position'
import { createOffset } from '@zengchaowu/ui-shared/components/CwPopup/plugins/offset'
import { createPreventOverflow } from '@zengchaowu/ui-shared/components/CwPopup/plugins/prevent-overflow'
import {
  DOC_IMAGE_ALIGN_ITEMS,
  DOC_IMAGE_CROP_HANDLES,
  DOC_IMAGE_FULL_CROP,
  DOC_IMAGE_SIZE_PRESETS,
  DOC_IMAGE_STYLE_ITEMS,
  createDocImageAlignCommands,
  createDocImageCaptionAttrs,
  createDocImageLinkAttrs,
  createDocImageReplaceAttrs,
  createDocImageResizeAttrs,
  createDocImageRotateAttrs,
  createDocImageSizeAttrs,
  createDocImageStyleCommands,
  isFullDocImageCrop,
  readDocImageFileNaturalSize,
  readDocImageNaturalSize,
  readDocImageNodeNaturalSize,
  readDocImageNodeView,
  writeDocImageNaturalSize,
  resolveDocImageContainerWidth,
  resolveDocImageCropRectStyle,
  resolveDocImageCropStage,
  resolveDocImageCropStep,
  resolveDocImageDisplayBox,
  resolveDocImageNaturalSize,
  resolveDocImageResizeStep,
  resolveDocImageRotateStyle,
  resolveDocImageSelection,
  resolveDocImageStyleClass,
  resolveDocImageWrapperStyle,
  isDocImageSelectionOnly,
} from '@zengchaowu/ui-shared/components/BsDocumentEditor/image/docImageBlock'
import type { DocNode } from '@zengchaowu/shared/functions/editor/doc/docTypes'
import { createDocImageCropFile } from '@zengchaowu/ui-shared/components/BsDocumentEditor/image/docImageCropFile'
import { CwPopup } from '../CwPopup/CwPopup'
import { CwIcon } from '../CwIcon/CwIcon'
import { CwInput } from '../CwInput/CwInput'
import { CwButton } from '../CwButton/CwButton'
import { DocGlyphIcon } from './DocGlyphIcon'
import { BsDocumentOcrDialog } from './BsDocumentOcrDialog'
import type { DocGlyphIconName } from '@zengchaowu/ui-shared/components/BsDocumentEditor/docGlyphIcons'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'
import { useBsDocumentEditorContext } from './context'
import { docPathKey } from '@zengchaowu/ui-shared/components/BsDocumentEditor/dom/docDomMapping'
import type {
  DocImageAlign,
  DocImageAlignItem,
  DocImageCropDragTarget,
  DocImageCropHandleItem,
  DocImageCropRect,
  DocImageStyleItem,
} from '@zengchaowu/ui-shared/components/BsDocumentEditor/image/docImageBlock'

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
  const { controller, state, readonly, selecting, uploadImage, imageOcr, comments } = useBsDocumentEditorContext()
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
  const [styleMenuOpen, setStyleMenuOpen] = useState(false)
  /** 尺寸 / 图注 / 链接共用一个浮层，锚定到被点击的工具条按钮 */
  const [activePopup, setActivePopup] = useState<'size' | 'caption' | 'link' | null>(null)
  const [popupReference, setPopupReference] = useState<VirtualElement | undefined>(undefined)
  const [captionDraft, setCaptionDraft] = useState('')
  const [linkDraft, setLinkDraft] = useState('')
  /** 裁剪态：进入后显示整张原图 + 裁剪框，确认时栅格化成新图 */
  const [cropEditing, setCropEditing] = useState(false)
  /** 裁剪草稿：相对原图的比例 */
  const [cropDraft, setCropDraft] = useState<DocImageCropRect>({ ...DOC_IMAGE_FULL_CROP })
  /** 裁剪态的原图元素：确认时直接拿它绘制，避免重新请求 */
  const cropImgRef = useRef<HTMLImageElement | null>(null)
  /** 正在生成并上传裁剪结果：避免回车连按重复上传 */
  const [cropBusy, setCropBusy] = useState(false)
  /** OCR 校对弹窗：点击工具条「提取文字」后打开，识别过程在弹窗内完成 */
  const [ocrOpen, setOcrOpen] = useState(false)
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

  /** 裁剪态的舞台：显示整张原图，裁剪框叠在上面 */
  const cropStage = resolveDocImageCropStage({
    displayWidth: box.width,
    displayHeight: box.height,
    naturalWidth: natural.width,
    naturalHeight: natural.height,
    containerWidth,
  })

  const wrapperStyle = cropEditing
    ? {
        ...resolveDocImageWrapperStyle({
          width: cropStage.width,
          offsetX: view.offsetX,
          inline,
          align: view.align,
        }),
        aspectRatio: `${cropStage.width} / ${cropStage.height}`,
      }
    : {
        ...resolveDocImageWrapperStyle({
          width: box.width,
          offsetX: dragWidth != null ? dragOffset : view.offsetX,
          inline,
          align: view.align,
        }),
        // 已知原图尺寸时用 aspect-ratio 预留高度：重挂时图片还没 load 也不会先塌成占位高度；
        // 有图注时不锁宽高比，否则图注会被挤到固定高度之外
        ...(natural.width > 0 && natural.height > 0 && !view.caption
          ? { aspectRatio: `${box.width} / ${box.height}` }
          : {}),
      }

  /** 正常展示：图片铺满图片框，旋转叠加在最外层 */
  const imageStyle: Record<string, string> = {
    width: '100%',
    ...resolveDocImageRotateStyle(view.rotate),
  }
  const cropRectStyle = resolveDocImageCropRectStyle(cropDraft)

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

  /** 裁剪态拖拽会话：手柄改边，框内平移 */
  const cropDragRef = useRef({
    pointerId: null as number | null,
    target: 'move' as DocImageCropDragTarget,
    startCrop: { ...DOC_IMAGE_FULL_CROP } as DocImageCropRect,
    startX: 0,
    startY: 0,
  })

  /**
   * 确认裁剪：把裁剪结果栅格化成新图上传，用新地址覆盖原图。
   *
   * 裁剪框没有拖动过时不产生新图；栅格化或上传失败时保持原图不变，只退出裁剪态。
   */
  async function confirmCrop() {
    if (cropBusy) return
    const crop = { ...cropDraft }
    const image = cropImgRef.current
    if (!image || !uploadImage || isFullDocImageCrop(crop)) {
      setCropEditing(false)
      return
    }
    const displayWidth = Math.max(1, Math.round(cropStage.width * crop.width))
    setCropBusy(true)
    try {
      const file = await createDocImageCropFile({ image, crop, fileName: view.alt || undefined })
      if (file) {
        const [result, naturalSize] = await Promise.all([uploadImage(file), readDocImageFileNaturalSize(file)])
        const attrs: Record<string, unknown> = {
          src: result.publicUrl,
          alt: view.alt || file.name,
          width: displayWidth,
          offsetX: null,
        }
        if (naturalSize) {
          attrs.naturalWidth = naturalSize.width
          attrs.naturalHeight = naturalSize.height
        }
        updateAttrs(attrs)
      }
    } catch (error) {
      console.warn('[bs-document-image] crop failed', error)
    } finally {
      setCropBusy(false)
      setCropEditing(false)
    }
  }

  /** 取消裁剪：丢弃草稿，节点保持原样 */
  function cancelCrop() {
    setCropEditing(false)
  }

  /** 进入裁剪：从整图开始拖，确认后栅格化成新图覆盖原图 */
  function enterCrop() {
    if (!showControls || !uploadImage) return
    setCropDraft({ ...DOC_IMAGE_FULL_CROP })
    setCropEditing(true)
    setAlignMenuOpen(false)
  }

  function startCropDrag(event: ReactPointerEvent<HTMLSpanElement>, target: DocImageCropDragTarget) {
    if (readonly) return
    event.preventDefault()
    event.stopPropagation()
    cropDragRef.current = {
      pointerId: event.pointerId,
      target,
      startCrop: { ...cropDraft },
      startX: event.clientX,
      startY: event.clientY,
    }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function onCropDragMove(event: ReactPointerEvent<HTMLSpanElement>) {
    if (event.pointerId !== cropDragRef.current.pointerId) return
    const session = cropDragRef.current
    setCropDraft(resolveDocImageCropStep({
      target: session.target,
      startCrop: session.startCrop,
      startX: session.startX,
      startY: session.startY,
      clientX: event.clientX,
      clientY: event.clientY,
      stageWidth: cropStage.width,
      stageHeight: cropStage.height,
    }))
  }

  function stopCropDrag(event: ReactPointerEvent<HTMLSpanElement>) {
    if (event.pointerId !== cropDragRef.current.pointerId) return
    const handle = event.currentTarget
    if (handle.hasPointerCapture(event.pointerId)) handle.releasePointerCapture(event.pointerId)
    cropDragRef.current.pointerId = null
  }

  /** 裁剪态快捷键：Enter 确认、Esc 取消 */
  useEffect(() => {
    if (!cropEditing) return
    const onKeydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        cancelCrop()
      } else if (event.key === 'Enter') {
        event.preventDefault()
        confirmCrop()
      }
    }
    window.addEventListener('keydown', onKeydown)
    return () => window.removeEventListener('keydown', onKeydown)
  }, [cropEditing, cropDraft, cropStage.width, cropStage.height])

  /** 选区离开图片（点到正文别处）时退出裁剪，不写回草稿 */
  useEffect(() => {
    if (!showControls) setCropEditing(false)
  }, [showControls])

  const CROP_EDGE_CLASS: Record<'top' | 'right' | 'bottom' | 'left', string> = {
    top: 'border-t-2',
    right: 'border-r-2',
    bottom: 'border-b-2',
    left: 'border-l-2',
  }

  /** 手柄的细线方位：朝裁剪框内部画边框，拼成 L 形 */
  const cropHandleEdgeClass = (handle: DocImageCropHandleItem) =>
    handle.edges.map((edge) => CROP_EDGE_CLASS[edge]).join(' ')

  /** 对齐子弹层的定位：从工具条按钮下方浮出，与块手柄菜单同一套插件 */
  const alignPlugins: PopupPluginFunction[] = [
    createDimensions(),
    createFlip({ padding: 8 }),
    createPosition(),
    createOffset({ offset: 6 }),
    createPreventOverflow({ padding: 8 }),
  ]
  const alignPanelClass = `${CW_GLASS_FROSTED_MENU_CHROME_CLASS} ![box-shadow:var(--shadow-2)] w-[8.5rem] p-1`

  function onAlignSelect(item: DocImageAlignItem) {
    if (item.disabled) return
    if (item.align === 'left' || item.align === 'center' || item.align === 'right') setAlign(item.align)
    setAlignMenuOpen(false)
  }

  const stylePanelClass = `${CW_GLASS_FROSTED_MENU_CHROME_CLASS} ![box-shadow:var(--shadow-2)] w-[10rem] p-1`

  /** 图片框类名：裁剪与显示样式都作用在这一层 */
  const frameClass = `bs-doc-image-frame relative block h-full w-full ${resolveDocImageStyleClass(view.style)}`

  /** 切换显示样式：只改当前这张图 */
  function onStyleSelect(item: DocImageStyleItem) {
    for (const command of createDocImageStyleCommands(item.style, { path, doc: state.doc })) {
      controller.execute(command)
    }
    setStyleMenuOpen(false)
  }

  /** 应用到本文所有图片 */
  function onApplyStyleToAll() {
    for (const command of createDocImageStyleCommands(view.style, {
      path,
      doc: state.doc,
      applyAll: true,
    })) {
      controller.execute(command)
    }
    setStyleMenuOpen(false)
  }

  /** 打开尺寸 / 图注 / 链接浮层，锚定到被点击的工具条按钮 */
  function openToolbarPopup(kind: 'size' | 'caption' | 'link', event: ReactMouseEvent<HTMLButtonElement>) {
    const anchor = event.currentTarget
    const rect = anchor.getBoundingClientRect()
    setPopupReference({ getBoundingClientRect: () => rect })
    setCaptionDraft(view.caption)
    setLinkDraft(view.href)
    setActivePopup(kind)
    setAlignMenuOpen(false)
    setStyleMenuOpen(false)
  }

  function applySize(ratio: number) {
    updateAttrs(createDocImageSizeAttrs(ratio, containerWidth || box.width))
    setActivePopup(null)
  }

  function applyCaption() {
    updateAttrs(createDocImageCaptionAttrs(captionDraft))
    setActivePopup(null)
  }

  function applyLink() {
    updateAttrs(createDocImageLinkAttrs(linkDraft))
    setActivePopup(null)
  }

  /** 顺时针旋转 90° */
  function rotateImage() {
    updateAttrs(createDocImageRotateAttrs(view.rotate))
  }

  /** 双击图片打开图片链接 */
  function openImageLink() {
    if (view.href) window.open(view.href, '_blank', 'noopener,noreferrer')
  }

  /**
   * 图片选中工具条：分组顺序与参考稿一致。
   *
   * 依次是「提取文字 / 下载」「样式（子弹层）/ 尺寸 / 裁剪」「图注 / 链接」
   * 「旋转 / 对齐」「替换 / 评论」；裁剪需要宿主提供上传能力，缺省时置灰。
   */
  const toolbarGroups: DocImageToolbarItem[][] = [
    [
      { id: 'ocr', icon: 'image-ocr', label: t('commonDocEditor.imageOcr'), disabled: !imageOcr || readonly },
      { id: 'download', icon: 'image-download', label: t('commonDocEditor.imageDownload') },
    ],
    [
      { id: 'size', icon: 'image-size', label: t('commonDocEditor.imageSize') },
      {
        id: 'crop',
        icon: 'image-crop',
        label: t('commonDocEditor.imageCrop'),
        disabled: !uploadImage,
      },
    ],
    [
      { id: 'caption', icon: 'paragraph', label: t('commonDocEditor.imageCaption') },
      { id: 'link', icon: 'image-link', label: t('commonDocEditor.imageLink') },
    ],
    [
      { id: 'rotate', icon: 'image-rotate', label: t('commonDocEditor.imageRotateLeft') },
    ],
    [
      { id: 'replace', icon: 'image-replace', label: t('commonDocEditor.imageReplace') },
      { id: 'comment', icon: 'image-comment', label: t('commonDocEditor.imageComment'), disabled: !comments || readonly },
    ],
  ]

  /** 对齐按钮图标跟着当前对齐方式变化 */
  const alignGlyph: DocGlyphIconName =
    view.align === 'center' ? 'align-center' : view.align === 'right' ? 'align-right' : 'align-left'

  function onToolbarItem(id: string, event: ReactMouseEvent<HTMLButtonElement>) {
    if (id === 'download') void downloadImage()
    else if (id === 'replace') fileRef.current?.click()
    else if (id === 'crop') enterCrop()
    else if (id === 'size' || id === 'caption' || id === 'link') openToolbarPopup(id, event)
    else if (id === 'rotate') rotateImage()
    else if (id === 'ocr') setOcrOpen(true)
    else if (id === 'comment') comments?.controller.startImageDraft(path)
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
      {cropEditing ? (
        <span
          data-role="imageCropper"
          className="bs-doc-crop-stage relative block h-full w-full select-none overflow-hidden"
        >
          <img
            ref={cropImgRef}
            src={view.src}
            alt={view.alt}
            className="block h-full w-full select-none"
            draggable={false}
          />
          <span
            data-role="crop-rect"
            className="bs-doc-crop-rect absolute"
            style={cropRectStyle}
            onPointerDown={(event) => startCropDrag(event, 'move')}
            onPointerMove={onCropDragMove}
            onPointerUp={stopCropDrag}
            onPointerCancel={stopCropDrag}
          >
            {DOC_IMAGE_CROP_HANDLES.map((handle) => (
              <span
                key={handle.orient}
                data-orient={`crop-handle-${handle.orient}`}
                className={`bs-doc-crop-handle absolute h-3 w-3 border-solid border-[var(--text-color-anti)] ${cropHandleEdgeClass(handle)}`}
                style={handle.style}
                onPointerDown={(event) => startCropDrag(event, handle.orient)}
                onPointerMove={onCropDragMove}
                onPointerUp={stopCropDrag}
                onPointerCancel={stopCropDrag}
              />
            ))}
          </span>
        </span>
      ) : (
        <span
          data-role="imageFrame"
          className={frameClass}
        >
          <img
            ref={imgRef}
            src={view.src}
            alt={view.alt}
            className="block h-auto max-w-full select-none"
            draggable={false}
            style={imageStyle}
            onLoad={measure}
            onClick={selectSelf}
            onDoubleClick={(event) => {
              event.stopPropagation()
              openImageLink()
            }}
          />
        </span>
      )}

      {/* 图注：图片下方的一行说明文字 */}
      {!cropEditing && view.caption ? (
        <span
          className="bs-doc-image-caption mt-1 block px-1 text-center text-xs leading-snug text-[var(--text-color-secondary)]"
          data-role="imageCaption"
        >{view.caption}</span>
      ) : null}

      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onReplaceFile} />

      {showControls && cropEditing ? (
        <span
          data-role="imageCropBar"
          className={`${CW_GLASS_FROSTED_MENU_CHROME_CLASS} absolute left-1/2 top-[-44px] flex -translate-x-1/2 items-center gap-1 whitespace-nowrap px-1.5 py-0.5 ![box-shadow:var(--shadow-2)]`}
          onMouseDown={(event) => event.preventDefault()}
        >
          <span className="px-1 text-xs text-[var(--text-color-secondary)]">
            {t('commonDocEditor.imageCrop')}
          </span>
          <button
            type="button"
            className={`${toolbarBtn} w-auto px-2 text-xs`}
            data-role="imageCropCancel"
            onClick={(event) => {
              event.stopPropagation()
              cancelCrop()
            }}
          >
            {t('commonDocEditor.imageCropCancel')}
          </button>
          <button
            type="button"
            className="inline-flex h-7 items-center rounded border-0 bg-[var(--brand-color-6)] px-2 text-xs text-[var(--text-color-anti)]"
            data-role="imageCropConfirm"
            onClick={(event) => {
              event.stopPropagation()
              confirmCrop()
            }}
          >
            {t('commonDocEditor.imageCropConfirm')}
          </button>
        </span>
      ) : null}

      {showControls && !cropEditing ? (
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
              {/* 图片显示样式子弹层：8 个预设 + 应用到本文所有图片 */}
              {index === 1 ? (
                <CwPopup
                  modelValue={styleMenuOpen}
                  onUpdateModelValue={setStyleMenuOpen}
                  placement="bottom-start"
                  trigger="manual"
                  plugins={alignPlugins}
                  popupClass={stylePanelClass}
                  triggerClass=""
                  closeOnClickOutside
                  triggerSlot={
                    <button
                      type="button"
                      className={toolbarBtn}
                      title={t('commonDocEditor.imageStyle')}
                      aria-label={t('commonDocEditor.imageStyle')}
                      aria-haspopup="menu"
                      aria-expanded={styleMenuOpen}
                      data-role="imageStyleSelect"
                      onClick={(event) => {
                        event.stopPropagation()
                        setStyleMenuOpen(!styleMenuOpen)
                      }}
                    >
                      <DocGlyphIcon name="image-style" />
                    </button>
                  }
                >
                  <div role="menu" className="flex flex-col gap-1">
                    <div className="grid grid-cols-4 gap-1" data-role="imageStyleList">
                      {DOC_IMAGE_STYLE_ITEMS.map((item) => (
                        <button
                          key={item.style}
                          type="button"
                          title={t(item.labelKey)}
                          aria-label={t(item.labelKey)}
                          aria-pressed={item.style === view.style}
                          data-role={`imageStyleItem-${item.style}`}
                          className={[
                            'flex h-9 w-9 items-center justify-center rounded border p-0.5 transition-colors hover:bg-[var(--bg-color-component-hover)]',
                            item.style === view.style
                              ? 'border-[var(--brand-color-6)]'
                              : 'border-transparent',
                          ].join(' ')}
                          onMouseDown={(event) => event.preventDefault()}
                          onClick={(event) => {
                            event.stopPropagation()
                            onStyleSelect(item)
                          }}
                        >
                          {item.style === 'default' ? (
                            <span className="flex h-6 w-full items-center justify-center rounded-[0.125rem] bg-[var(--bg-color-secondarycontainer)] text-xs leading-none text-[var(--text-color-secondary)]">
                              {t(item.labelKey)}
                            </span>
                          ) : (
                            <span className={`bs-doc-image-style-preview h-6 w-6 ${item.className}`} />
                          )}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      className="rounded border-0 bg-transparent px-1 py-1 text-left text-xs text-[var(--text-color-secondary)] hover:bg-[var(--bg-color-component-hover)]"
                      data-role="imageStyleApplyAll"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={(event) => {
                        event.stopPropagation()
                        onApplyStyleToAll()
                      }}
                    >
                      {t('commonDocEditor.imageStyleApplyAll')}
                    </button>
                  </div>
                </CwPopup>
              ) : null}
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
                    onToolbarItem(item.id, event)
                  }}
                >
                  <DocGlyphIcon name={item.icon} />
                </button>
              ))}
              {/* 对齐子弹层：左 / 居中 / 右 / 两端，图标 + 文案与参考稿一致 */}
              {index === 3 ? (
                <CwPopup
                  modelValue={alignMenuOpen}
                  onUpdateModelValue={setAlignMenuOpen}
                  placement="bottom-start"
                  trigger="manual"
                  plugins={alignPlugins}
                  popupClass={alignPanelClass}
                  triggerClass=""
                  closeOnClickOutside
                  triggerSlot={
                    <button
                      type="button"
                      className={`${toolbarBtn} w-auto gap-0.5 px-1`}
                      title={t('commonDocEditor.imageAlign')}
                      aria-label={t('commonDocEditor.imageAlign')}
                      aria-haspopup="menu"
                      aria-expanded={alignMenuOpen}
                      data-role="alignSelect"
                      onClick={(event) => {
                        event.stopPropagation()
                        setAlignMenuOpen(!alignMenuOpen)
                      }}
                    >
                      <DocGlyphIcon name={alignGlyph} />
                      <CwIcon
                        name="common--dir--arrow-down-line"
                        prefix="icon"
                        size={0.75}
                        className={alignMenuOpen ? 'rotate-180' : ''}
                      />
                    </button>
                  }
                >
                  <div role="menu" className="flex flex-col gap-0.5">
                    {DOC_IMAGE_ALIGN_ITEMS.map((item) => (
                      <button
                        key={item.align}
                        type="button"
                        disabled={item.disabled}
                        aria-pressed={item.align === view.align}
                        data-role={`alignSelect__list_${item.align}`}
                        className={[
                          CW_GLASS_FROSTED_MENU_ITEM_CLASS,
                          item.disabled
                            ? 'cursor-default opacity-40'
                            : item.align === view.align
                              ? CW_GLASS_FROSTED_MENU_ITEM_SELECTED_CLASS
                              : CW_GLASS_FROSTED_MENU_ITEM_HOVER_CLASS,
                        ].join(' ')}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={(event) => {
                          event.stopPropagation()
                          onAlignSelect(item)
                        }}
                      >
                        <DocGlyphIcon name={item.icon} className="text-[var(--text-color-primary)]" />
                        <span className="min-w-0 flex-1 truncate text-left">{t(item.labelKey)}</span>
                      </button>
                    ))}
                  </div>
                </CwPopup>
              ) : null}
            </Fragment>
          ))}
        </span>
      ) : null}

      {/* 尺寸 / 图注 / 链接：从被点击的工具条按钮下方浮出 */}
      <CwPopup
        modelValue={activePopup !== null}
        virtualReference={popupReference}
        placement="bottom-start"
        trigger="manual"
        plugins={alignPlugins}
        popupClass={`${CW_GLASS_FROSTED_MENU_CHROME_CLASS} ![box-shadow:var(--shadow-2)] w-[16rem] p-2`}
        triggerClass=""
        closeOnClickOutside
        onUpdateModelValue={(open) => {
          if (!open) setActivePopup(null)
        }}
      >
        {activePopup === 'size' ? (
          <div className="flex flex-col gap-1">
            {DOC_IMAGE_SIZE_PRESETS.map((preset) => (
              <button
                key={preset.ratio}
                type="button"
                className={`${CW_GLASS_FROSTED_MENU_ITEM_CLASS} ${CW_GLASS_FROSTED_MENU_ITEM_HOVER_CLASS}`}
                data-role={`imageSize-${preset.ratio}`}
                onMouseDown={(event) => event.preventDefault()}
                onClick={(event) => {
                  event.stopPropagation()
                  applySize(preset.ratio)
                }}
              >
                <span className="min-w-0 flex-1 text-left">{t(preset.labelKey)}</span>
              </button>
            ))}
          </div>
        ) : activePopup === 'caption' ? (
          <div className="flex items-center gap-2">
            <CwInput
              value={captionDraft}
              className="min-w-0 flex-1"
              size="medium"
              clearable={false}
              placeholder={t('commonDocEditor.imageCaptionPlaceholder')}
              onChange={setCaptionDraft}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  applyCaption()
                }
              }}
            />
            <CwButton type="primary" size="medium" onClick={applyCaption}>
              {t('commonDocEditor.linkSave')}
            </CwButton>
          </div>
        ) : activePopup === 'link' ? (
          <div className="flex items-center gap-2">
            <CwInput
              value={linkDraft}
              className="min-w-0 flex-1"
              size="medium"
              clearable={false}
              placeholder={t('commonDocEditor.imageLinkPlaceholder')}
              onChange={setLinkDraft}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  applyLink()
                }
              }}
            />
            <CwButton type="primary" size="medium" onClick={applyLink}>
              {t('commonDocEditor.linkSave')}
            </CwButton>
          </div>
        ) : null}
      </CwPopup>

      {showControls && !cropEditing ? (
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

      {/* OCR 校对弹窗：createPortal 到 body，识别 / 校对 / 插入均在弹窗内闭环 */}
      <BsDocumentOcrDialog
        open={ocrOpen}
        path={path}
        src={view.src}
        port={imageOcr}
        controller={controller}
        getImageElement={() => imgRef.current}
        onUpdateOpen={setOcrOpen}
      />
    </span>
  )
}

export default BsDocumentImageBlock
