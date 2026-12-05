/**
 * 输入区拖拽摄入：外部文件（拖入 / 粘贴）与工作区树节点（结构化引用 / 相对路径）两条通路。
 */
import type { DragEvent as ReactDragEvent, RefObject } from 'react'
import { hasExternalFileDrag } from '@zengchaowu/shared/functions/dom/fileDrag'
import {
  CW_TREE_NODE_DRAG_MIME,
  CW_TREE_NODE_REF_MIME,
  readCwTreeNodeDragIconKind,
  readCwTreeNodeDragRefs,
} from '@zengchaowu/ui-shared/components/CwTree/treeDragMime'
import { absolutePathFromTreeDrop } from '@zengchaowu/ui-shared/components/CwChatMessageComposer/functions/absolutePathFromTreeDrop'
import type { CwMessageInputFileDropMode } from '@zengchaowu/ui-shared/components/CwMessageInput/types'
import type { CwMessageInputExpose } from '../CwMessageInput/types'

export interface UseComposerTreeDropOptions {
  enableAttachments: boolean
  /** 宿主自管附件 UI 时，拖入文件不交给输入框内联 */
  externalAttachmentUi: boolean
  acceptTreePathDrop: boolean
  /** 本机项目根；与树拖拽相对路径拼接为绝对路径 */
  treeDropAbsoluteRoot?: string | null
  /** 宿主自定义的落文件处理 */
  onDroppedFiles?: (files: File[]) => void
  /** 缺省只有 `attach` 模式才把拖入文件交给待传附件栏 */
  fileDropMode: CwMessageInputFileDropMode
  messageInputRef: RefObject<CwMessageInputExpose | null>
  addPendingFiles: (files: File[] | FileList) => void
}

export function useComposerTreeDrop(options: UseComposerTreeDropOptions) {
  const {
    enableAttachments,
    externalAttachmentUi,
    acceptTreePathDrop,
    treeDropAbsoluteRoot,
    onDroppedFiles,
    fileDropMode,
    messageInputRef,
    addPendingFiles,
  } = options

  /** attach 模式下缺省把拖入 / 粘贴的本地文件加入待传附件栏 */
  const composerDroppedFiles =
    onDroppedFiles ?? (fileDropMode === 'attach' ? addPendingFiles : undefined)

  function ingestComposerDroppedFiles(files: File[]) {
    if (!enableAttachments || externalAttachmentUi) return
    if (composerDroppedFiles) {
      composerDroppedFiles(files)
      return
    }
    messageInputRef.current?.ingestDroppedFiles(files)
  }

  function onComposerDragOver(e: ReactDragEvent<HTMLDivElement>) {
    if (enableAttachments && hasExternalFileDrag(e.dataTransfer)) {
      e.preventDefault()
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'
    }
    if (!acceptTreePathDrop) return
    const dt = e.dataTransfer
    if (!dt) return
    const types = Array.from(dt.types ?? [])
    if (types.includes(CW_TREE_NODE_DRAG_MIME) || types.includes(CW_TREE_NODE_REF_MIME)) {
      e.preventDefault()
      dt.dropEffect = 'copy'
      return
    }
    if (types.includes('text/plain')) {
      e.preventDefault()
      dt.dropEffect = 'copy'
    }
  }

  function onTreeDrop(e: ReactDragEvent<HTMLDivElement>) {
    if (!acceptTreePathDrop) return
    const dt = e.dataTransfer
    if (!dt) return
    /** 结构化引用优先：业务对象（项目 / 文件夹 / 文件 / 模板）直接带 id 进 chip；多选时整组插入 */
    const refs = readCwTreeNodeDragRefs(dt)
    if (refs.length) {
      e.preventDefault()
      e.stopPropagation()
      for (const ref of refs) {
        messageInputRef.current?.insertFileRef({
          kind: ref.kind,
          id: ref.id,
          path: ref.name,
          label: ref.name,
          isDirectory: ref.kind === 'folder',
          ...(ref.icon ? { icon: ref.icon } : {}),
        })
      }
      return
    }
    const raw = dt.getData(CW_TREE_NODE_DRAG_MIME) || dt.getData('text/plain')
    const relOrKey = (raw.split(/\r?\n/)[0] ?? '').trim()
    if (!relOrKey) return
    e.preventDefault()
    e.stopPropagation()
    const root = treeDropAbsoluteRoot?.trim() ?? ''
    const pathToInsert = root ? absolutePathFromTreeDrop(root, relOrKey) : relOrKey
    messageInputRef.current?.insertFileRef({
      path: pathToInsert,
      label: pathToInsert.split('/').pop(),
      isDirectory: readCwTreeNodeDragIconKind(dt) === 'directory',
    })
  }

  function onComposerDrop(e: ReactDragEvent<HTMLDivElement>) {
    if (enableAttachments) {
      const list = e.dataTransfer?.files
      if (list && list.length > 0) {
        e.preventDefault()
        e.stopPropagation()
        ingestComposerDroppedFiles(Array.from(list))
        return
      }
    }
    onTreeDrop(e)
  }

  return {
    composerDroppedFiles,
    ingestComposerDroppedFiles,
    onComposerDragOver,
    onComposerDrop,
  }
}