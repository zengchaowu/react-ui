import type { ImComposer } from '@zengchaowu/shared/functions/im/createImComposer'
import type { DocNode } from '@zengchaowu/shared/functions/editor/doc/docTypes'
import { DOC_COMPOSER_IMAGE_NODE } from '@zengchaowu/shared/functions/editor/doc/docTypes'
import { isRasterImageFile } from '@zengchaowu/shared/functions/file/isRasterImageFile'
import { clampIndex } from '@zengchaowu/shared/functions/number/clampIndex'
import { resolveDroppedFilePath } from '@zengchaowu/ui-shared/components/CwMessageInput/functions/resolveDroppedFilePath'
import { readRasterFileDimensions } from '@zengchaowu/ui-shared/components/CwMessageInput/functions/readRasterFileDimensions'
import { fileToDataUrl } from '@zengchaowu/ui-shared/components/CwMessageInput/functions/fileToDataUrl'
import type {
  CwMessageInputAttachmentPreviewContextMenuEvent,
  CwMessageInputAttachmentPreviewItem,
  CwMessageInputInlineImagePreviewPayload,
} from '../types'
import type {
  CwMessageInputFileRef,
  CwMessageInputFileRefInput,
} from '@zengchaowu/ui-shared/components/CwMessageInput/types'

/**
 * 编辑器内联图片（wire format：`img[data-cw-inline-image src=data:|https:]`）与文件引用插入。
 *
 * 所有插入都走文档内核的 `insertInline`，落点就是当前选区，
 * 不再需要 tiptap 的 `insertContentAt(pos)`。
 */
export function useInlineImageClips(options: {
  composer: ImComposer
  disabled: boolean
  allowComposerAttachmentPipeline: boolean
  droppedFilePathResolver?: (file: File) => string
  onDroppedFiles?: (files: File[]) => void
  onAttachmentPreviewContextMenu?: (
    payload: CwMessageInputAttachmentPreviewContextMenuEvent,
  ) => void
  onInlineImagePreview?: (payload: CwMessageInputInlineImagePreviewPayload) => void
}) {
  const {
    composer,
    disabled,
    allowComposerAttachmentPipeline,
    droppedFilePathResolver,
    onDroppedFiles,
    onAttachmentPreviewContextMenu,
    onInlineImagePreview,
  } = options

  function partitionDroppedFiles(files: File[]): { raster: File[]; other: File[] } {
    const raster: File[] = []
    const other: File[] = []
    for (const file of files) {
      if (!file.name.length) continue
      if (isRasterImageFile(file)) raster.push(file)
      else other.push(file)
    }
    return { raster, other }
  }

  async function buildImageClipNodes(files: File[]): Promise<DocNode[]> {
    return Promise.all(
      files.map(async (file) => {
        let naturalWidth = 0
        let naturalHeight = 0
        try {
          const dim = await readRasterFileDimensions(file)
          naturalWidth = dim.width
          naturalHeight = dim.height
        } catch {
          /* CwImageFit onLoad 兜底 */
        }
        const previewSrc = await fileToDataUrl(file)
        return {
          type: DOC_COMPOSER_IMAGE_NODE,
          attrs: {
            previewSrc,
            name: file.name || 'image',
            naturalWidth,
            naturalHeight,
          },
        }
      }),
    )
  }

  function resolvePathForDroppedFile(file: File): string {
    return droppedFilePathResolver?.(file) ?? resolveDroppedFilePath(file)
  }

  function buildFileRefNodes(files: File[]): DocNode[] {
    const stamp = Date.now()
    return files.map((file, index) => {
      const path = resolvePathForDroppedFile(file)
      const id = `ref_${stamp}_${index}_${Math.random().toString(36).slice(2, 9)}`
      const label = file.name || path.split(/[/\\]/).pop() || path
      return {
        type: 'imFileRef',
        attrs: { id, path, label },
      }
    })
  }

  /** 光栅图 + 其它文件一次插入，避免异步读图期间 file clip 触发 prune 清掉预览 File */
  async function insertDroppedFiles(files: File[]): Promise<void> {
    if (disabled) return
    const { raster, other } = partitionDroppedFiles(files)
    if (raster.length === 0 && other.length === 0) return
    const imageNodes = raster.length > 0 ? await buildImageClipNodes(raster) : []
    const fileNodes = other.length > 0 ? buildFileRefNodes(other) : []
    composer.insertInline([...imageNodes, ...fileNodes])
  }

  /** 只插图片 clip（粘贴 / 工具栏等入口） */
  async function insertImageClips(files: File[]): Promise<void> {
    if (disabled || files.length === 0) return
    composer.insertInline(await buildImageClipNodes(files))
  }

  function hasInlineImageClips(): boolean {
    return composer.hasInlineImage()
  }

  function buildInlineAttachmentPreviewItems(): {
    items: CwMessageInputAttachmentPreviewItem[]
    srcOrder: string[]
  } {
    const items: CwMessageInputAttachmentPreviewItem[] = []
    const srcOrder: string[] = []
    for (const block of composer.getState().doc.content ?? []) {
      for (const node of block.content ?? []) {
        if (node.type !== DOC_COMPOSER_IMAGE_NODE) continue
        const src = String(node.attrs?.previewSrc ?? '').trim()
        if (!src || srcOrder.includes(src)) continue
        const name = String(node.attrs?.name ?? '').trim() || 'image'
        srcOrder.push(src)
        items.push({ key: src, file: new File([], name), kind: 'image', objectUrl: src })
      }
    }
    return { items, srcOrder }
  }

  function openInlineImageClipPreview(previewSrc: string): void {
    if (disabled) return
    const { items, srcOrder } = buildInlineAttachmentPreviewItems()
    if (items.length === 0) return
    const idx = srcOrder.indexOf(previewSrc.trim())
    onInlineImagePreview?.({
      items,
      startPosition: clampIndex(idx >= 0 ? idx : 0, items.length),
      ...(onAttachmentPreviewContextMenu ? { onContextMenu: onAttachmentPreviewContextMenu } : {}),
    })
  }

  function dispatchDroppedFiles(files: File[]): void {
    const list = Array.from(files).filter((file) => file.name.length > 0)
    if (list.length === 0) return
    onDroppedFiles?.(list)
  }

  /** 插入内联 clip（IM 拖入默认路径；工具栏等也可调用） */
  function ingestDroppedFiles(files: File[]): void {
    if (disabled || !allowComposerAttachmentPipeline) return
    const list = Array.from(files).filter((file) => file.name.length > 0)
    if (list.length === 0) return
    void insertDroppedFiles(list)
  }

  /** 文件引用插入（供外部调用） */
  function insertFileRef(ref: CwMessageInputFileRefInput): void {
    if (disabled) return
    composer.insertFileRef(ref)
  }

  /** 读取编辑器内全部文件引用；结构化引用带 `kind` / 业务 id */
  function getFileRefs(): CwMessageInputFileRef[] {
    return composer.getFileRefs().map((ref) => ({
      id: ref.id,
      path: ref.path,
      ...(ref.label ? { label: ref.label } : {}),
      ...(ref.lines ? { lines: ref.lines } : {}),
      ...(ref.isDirectory ? { isDirectory: true } : {}),
      ...(ref.refKind ? { kind: ref.refKind } : {}),
      ...(ref.icon ? { icon: ref.icon } : {}),
    }))
  }

  return {
    insertImageClips,
    insertDroppedFiles,
    hasInlineImageClips,
    openInlineImageClipPreview,
    dispatchDroppedFiles,
    ingestDroppedFiles,
    insertFileRef,
    getFileRefs,
  }
}
