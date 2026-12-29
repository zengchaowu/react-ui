/**
 * 插入面板（React 绑定）：面板状态、条目生成与选中分流。
 *
 * 条目本身由 shared 的 `createDocInsertItems` 生成；这里只把宿主的插入能力
 * 与两种图片来源（宿主选图 / 宿主上传兜底）接起来。
 */
import { useMemo, useRef, useState } from 'react'
import type { DocEditorCommand } from '@zengchaowu/shared/functions/editor/doc/docEditorCommands'
import {
  createDocInsertItems,
  type DocMenuTranslate,
} from '@zengchaowu/shared/functions/editor/doc/docMenuItems'
import type { VirtualElement } from '@zengchaowu/ui-shared/components/CwPopup/types/state'
import { createDocTemplateBlocks } from '@zengchaowu/shared/functions/editor/doc/docTemplates'
import { DOC_IMAGE_NODE } from '@zengchaowu/shared/functions/editor/doc/docTypes'
import type { BsDocumentEditorState } from '@zengchaowu/ui-shared/components/BsDocumentEditor/types'
import { pickDocImages } from '@zengchaowu/ui-shared/components/BsDocumentEditor/insert/docImagePicker'
import { pickDocAttachments } from '@zengchaowu/ui-shared/components/BsDocumentEditor/insert/docAttachmentPicker'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'

/** 插入面板依赖 */
export interface DocEditorInsertPanelOptions {
  /** 宿主注入的编辑器状态：读插入能力与上传能力 */
  state: BsDocumentEditorState
  execute: (command: DocEditorCommand) => void
  /** 打开链接弹窗：锚点是触发面板的按钮 */
  openLink: (anchor: HTMLElement | null) => void
  /** 打开跨文档引用块来源选择弹窗 */
  onRefBlock?: () => void
  /** 打开模板选择弹层（斜杠菜单复用同一处理分流） */
  onTemplate?: () => void
  /** 打开素材库选择弹层（斜杠菜单复用同一处理分流） */
  onAssetLibrary?: () => void
  /** 插入同步块并打开跨文档同步组配置 */
  onSyncGroup?: () => void
}

/** 插入面板状态与动作 */
export function useDocEditorInsertPanel(options: DocEditorInsertPanelOptions) {
  const t = useCommonDocEditorText()
  const { state } = options
  const [open, setOpen] = useState(false)
  const [reference, setReference] = useState<VirtualElement | undefined>(undefined)
  /** 触发面板的按钮：链接弹窗要贴在它下面 */
  const anchorRef = useRef<HTMLElement | null>(null)

  /** 插入面板条目：宿主没给图片来源时图片项置灰 */
  const insertItems = useMemo(
    () =>
      createDocInsertItems(t as DocMenuTranslate, {
        hasImage: Boolean(state.insert?.image || state.uploadImage),
        hasTable: Boolean(state.insert?.table),
        hasLink: true,
        hasFile: Boolean(state.insert?.file || state.uploadAttachment),
        hasAssetLibrary: Boolean(state.assetLibrary),
        hasRefBlock: Boolean(state.refBlockSource),
        hasSyncGroup: Boolean(state.syncGroups),
      }),
    [
      t,
      state.insert,
      state.uploadImage,
      state.uploadAttachment,
      state.assetLibrary,
      state.refBlockSource,
      state.syncGroups,
    ],
  )

  function openPanel(anchor: HTMLElement | null) {
    anchorRef.current = anchor
    setReference({
      getBoundingClientRect: () => anchor?.getBoundingClientRect() ?? new DOMRect(),
    })
    setOpen(true)
  }

  /** 宿主没提供选图能力时，退回到自带文件选择 + 上传 */
  function pickLocalImage() {
    const upload = state.uploadImage
    if (!upload) return
    pickDocImages({ controller: state.controller, upload })
  }

  /** 插入图片：优先用宿主的选图能力，其次用宿主的上传能力兜底 */
  function insertImage() {
    const handler = state.insert?.image
    if (handler) handler()
    else pickLocalImage()
  }

  /** 插入附件：优先用宿主的选文件能力，其次用宿主的上传能力兜底 */
  function insertFile() {
    const handler = state.insert?.file
    if (handler) {
      handler()
      return
    }
    const upload = state.uploadAttachment
    if (upload) pickDocAttachments({ controller: state.controller, upload })
  }

  /** 插入面板选中：先关面板，再按条目类型分流到宿主能力或数据化命令 */
  function onSelect(item: { action?: string; command?: unknown }) {
    setOpen(false)
    if (item.action === 'image') {
      insertImage()
      return
    }
    if (item.action === 'file') {
      insertFile()
      return
    }
    if (item.action === 'table') {
      state.insert?.table?.(3, 3)
      return
    }
    if (item.action === 'link') {
      options.openLink(anchorRef.current)
      return
    }
    if (item.action === 'refBlock') {
      options.onRefBlock?.()
      return
    }
    if (item.action === 'template') {
      options.onTemplate?.()
      return
    }
    if (item.action === 'assetLibrary') {
      options.onAssetLibrary?.()
      return
    }
    if (item.action === 'syncGroup') {
      options.onSyncGroup?.()
      return
    }
    if (item.command) options.execute(item.command as DocEditorCommand)
  }

  function onTableSelect(rows: number, cols: number) {
    setOpen(false)
    state.insert?.table?.(rows, cols)
  }

  /** 插入模板：模板骨架是 shared 的纯函数，文案用本库 i18n */
  function onTemplateSelect(id: string) {
    setOpen(false)
    const nodes = createDocTemplateBlocks(id, t as DocMenuTranslate)
    if (nodes.length) options.execute({ type: 'insertBlocks', nodes })
  }

  /** 插入素材库图片：素材地址直接成为图片节点的 src */
  function onAssetSelect(url: string) {
    setOpen(false)
    if (!url) return
    options.execute({ type: 'insertInline', nodes: [{ type: DOC_IMAGE_NODE, attrs: { src: url } }] })
  }

  return {
    open,
    setOpen,
    reference,
    insertItems,
    openPanel,
    onSelect,
    onTableSelect,
    onTemplateSelect,
    onAssetSelect,
    insertImage,
    insertFile,
  }
}
