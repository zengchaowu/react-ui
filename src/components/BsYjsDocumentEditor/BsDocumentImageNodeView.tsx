import { useRef, useState, type ChangeEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { NodeViewWrapper, type NodeViewProps } from '@zengchaowu/ui-shared-rich-text-react'
import { clampWorkDocImageWidth } from '@zengchaowu/shared/functions/work/clampWorkDocImageWidth'
import { downloadInBrowserResolved } from '@zengchaowu/shared/functions/download/downloadInBrowserResolved'
import { createBrowserDownloadDepsFromGlobalThis } from '@zengchaowu/shared/functions/download/createBrowserDownloadDepsFromGlobalThis'
import { useBsDocumentNodeSelection } from './useBsDocumentNodeSelection'
import { useBsDocumentEditable } from './useBsDocumentEditable'
import type { BsDocumentImageUpload } from '@zengchaowu/ui-shared/components/BsYjsDocumentEditor/types'
import { CwIcon } from '../CwIcon/CwIcon'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'

const toolbarBtn =
  'inline-flex h-7 w-7 items-center justify-center rounded border-0 bg-transparent text-[var(--text-color-primary)] transition-colors hover:bg-[var(--bg-color-component-hover)]'
const toolbarBtnOn = 'bg-[var(--button-brand-tint-active-bg)] text-[var(--brand-color-6)]'
const handleClass =
  'absolute z-[var(--z-index-float)] h-3 w-3 rounded-full border-2 border-[var(--brand-color-6)] bg-[var(--bg-color-container)]'

type Props = NodeViewProps & { uploadImage: BsDocumentImageUpload }

export function BsDocumentImageNodeView({
  editor,
  node,
  getPos,
  updateAttributes,
  uploadImage,
}: Props) {
  const t = useCommonDocEditorText()
  const imgRef = useRef<HTMLImageElement | null>(null)
  const fileRef = useRef<HTMLInputElement | null>(null)
  const [dragWidth, setDragWidth] = useState<number | null>(null)
  const resize = useRef({ startX: 0, startWidth: 0, currentWidth: 0, direction: 1 as 1 | -1 })

  const editable = useBsDocumentEditable(editor)
  const { solelySelected, inSelection } = useBsDocumentNodeSelection(editor, getPos)
  const nodeWidth = (node.attrs.width as number | null) ?? null
  const displayWidth = dragWidth ?? nodeWidth
  const align = (node.attrs.align as string | null) ?? 'left'
  const wrapperStyle: Record<string, string> = {}
  // 行内节点右侧留 2px，保证行尾光标能显示出来
  wrapperStyle.maxWidth = 'calc(100% - 2px)'
  if (displayWidth) wrapperStyle.width = `${displayWidth}px`
  if (align === 'center') {
    // 居中 / 右对齐要独占一行，inline-block 的 margin auto 不生效
    wrapperStyle.display = 'block'
    wrapperStyle.marginLeft = 'auto'
    wrapperStyle.marginRight = 'auto'
  } else if (align === 'right') {
    wrapperStyle.display = 'block'
    wrapperStyle.marginLeft = 'auto'
    wrapperStyle.marginRight = '0'
  } else {
    wrapperStyle.marginLeft = '0'
    wrapperStyle.marginRight = 'auto'
  }
  // 与代码块选中态保持一致：1px 品牌色描边（用 box-shadow 不挤占布局）
  if (inSelection) wrapperStyle.boxShadow = '0 0 0 1px var(--brand-color-6)'

  function selectSelf() {
    if (editable) editor.commands.setNodeSelection(getPos())
  }
  function setAlign(next: 'left' | 'center' | 'right') {
    updateAttributes({ align: next === 'left' ? null : next })
  }
  function removeImage() {
    const from = getPos()
    editor.chain().focus().deleteRange({ from, to: from + node.nodeSize }).run()
  }
  async function downloadImage() {
    const src = node.attrs.src as string | null
    if (!src) return
    await downloadInBrowserResolved(
      { url: src, filename: (node.attrs.alt as string | null) || 'image' },
      createBrowserDownloadDepsFromGlobalThis(),
    )
  }
  async function onReplaceFile(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target
    const file = input.files?.[0]
    input.value = ''
    if (!file) return
    try {
      const result = await uploadImage(file)
      updateAttributes({ src: result.publicUrl, alt: file.name })
    } catch (error) {
      console.warn('[bs-document-image] replace failed', error)
    }
  }
  function startResize(event: ReactPointerEvent, corner: 'nw' | 'ne' | 'sw' | 'se') {
    const img = imgRef.current
    if (!img) return
    event.preventDefault()
    const startWidth = img.getBoundingClientRect().width
    resize.current = {
      startX: event.clientX,
      startWidth,
      currentWidth: Math.round(startWidth),
      direction: corner.includes('w') ? -1 : 1,
    }
    setDragWidth(resize.current.currentWidth)
    window.addEventListener('pointermove', onResizeMove)
    window.addEventListener('pointerup', stopResize, { once: true })
  }
  function onResizeMove(event: PointerEvent) {
    const state = resize.current
    const width = clampWorkDocImageWidth(
      state.startWidth,
      event.clientX - state.startX,
      state.direction,
      editor.view.dom.clientWidth,
    )
    state.currentWidth = width
    setDragWidth(width)
  }
  function stopResize() {
    window.removeEventListener('pointermove', onResizeMove)
    updateAttributes({ width: resize.current.currentWidth })
    setDragWidth(null)
  }

  return (
    <NodeViewWrapper
      className={`work-doc-image-node relative inline-block max-w-full align-bottom ${editable ? 'transition-shadow hover:shadow-[0_0_0_1px_var(--brand-color-6)]' : ''}`}
      style={wrapperStyle}
      data-work-doc-image="true"
    >
      {/* eslint-disable-next-line jsx-a11y/alt-text */}
      <img
        ref={imgRef}
        src={node.attrs.src}
        alt={(node.attrs.alt as string) ?? ''}
        className="block max-w-full select-none"
        style={displayWidth ? { width: '100%' } : undefined}
        draggable={false}
        onClick={(event) => {
          event.stopPropagation()
          selectSelf()
        }}
      />
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onReplaceFile} />

      {solelySelected && editable && (
        <>
          <div
            className="absolute -top-11 left-1/2 z-[var(--z-index-float)] flex -translate-x-1/2 items-center gap-0.5 whitespace-nowrap rounded-lg border border-[var(--border-color)] bg-[var(--bg-color-container)] px-1.5 py-1 ![box-shadow:var(--shadow-2)]"
            onMouseDown={(event) => event.preventDefault()}
          >
            <button type="button" className={`${toolbarBtn} cursor-default opacity-40`} title={t('commonDocEditor.imageComingSoon')} aria-label={t('commonDocEditor.imageCrop')}>
              <CwIcon name="common--action--crop-line" prefix="icon" size={1} />
            </button>
            <button type="button" className={toolbarBtn} title={t('commonDocEditor.imageDownload')} aria-label={t('commonDocEditor.imageDownload')} onClick={(event) => { event.stopPropagation(); void downloadImage() }}>
              <CwIcon name="common--action--download-line" prefix="icon" size={1} />
            </button>
            <button type="button" className={toolbarBtn} title={t('commonDocEditor.imageReplace')} aria-label={t('commonDocEditor.imageReplace')} onClick={(event) => { event.stopPropagation(); fileRef.current?.click() }}>
              <CwIcon name="common--action--refresh-line" prefix="icon" size={1} />
            </button>
            <span className="mx-1 h-4 w-px shrink-0 bg-[var(--border-color)]" />
            {(['left', 'center', 'right'] as const).map((value) => (
              <button key={value} type="button" className={[toolbarBtn, align === value && toolbarBtnOn].filter(Boolean).join(' ')} title={t(`commonDocEditor.imageAlign${value === 'left' ? 'Left' : value === 'center' ? 'Center' : 'Right'}`)} aria-label={t(`commonDocEditor.imageAlign${value === 'left' ? 'Left' : value === 'center' ? 'Center' : 'Right'}`)} onClick={(event) => { event.stopPropagation(); setAlign(value) }}>
                <CwIcon name={`common--doc--align-${value}-line`} prefix="icon" size={1} />
              </button>
            ))}
            <span className="mx-1 h-4 w-px shrink-0 bg-[var(--border-color)]" />
            <button type="button" className={toolbarBtn} title={t('commonDocEditor.imageDelete')} aria-label={t('commonDocEditor.imageDelete')} onClick={(event) => { event.stopPropagation(); removeImage() }}>
              <CwIcon name="common--action--trash-line" prefix="icon" size={1} />
            </button>
          </div>
          <span className={`${handleClass} -left-1.5 -top-1.5 cursor-nwse-resize`} onPointerDown={(event) => startResize(event, 'nw')} />
          <span className={`${handleClass} -right-1.5 -top-1.5 cursor-nesw-resize`} onPointerDown={(event) => startResize(event, 'ne')} />
          <span className={`${handleClass} -bottom-1.5 -left-1.5 cursor-nesw-resize`} onPointerDown={(event) => startResize(event, 'sw')} />
          <span className={`${handleClass} -bottom-1.5 -right-1.5 cursor-nwse-resize`} onPointerDown={(event) => startResize(event, 'se')} />
        </>
      )}
    </NodeViewWrapper>
  )
}

export default BsDocumentImageNodeView
