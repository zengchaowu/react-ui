/**
 * 文档链接（React 绑定）：工具栏弹窗与正文里的链接气泡。
 *
 * 链接语义都在 ui-shared 的 `link/docLink` 里（选区判定、地址写回、气泡悬停状态机），
 * 这里只把状态接到 React 的 state / ref 上。
 */
import { useMemo, useRef, useState } from 'react'
import type { DocEditorController } from '@zengchaowu/shared/functions/editor/doc/createDocEditorController'
import type { DocEditorState } from '@zengchaowu/shared/functions/editor/doc/docEditorState'
import { copyTextToClipboard } from '@zengchaowu/shared/functions/dom/copyTextToClipboard'
import type { VirtualElement } from '@zengchaowu/ui-shared/components/CwPopup/types/state'
import type { DocEditorPlugin } from '@zengchaowu/ui-shared/components/BsDocumentEditor/plugins'
import {
  applyDocLinkHref,
  createDocLinkBubble,
  readDocLinkSelection,
} from '@zengchaowu/ui-shared/components/BsDocumentEditor/link/docLink'
import { docAnchorBelow } from '@zengchaowu/ui-shared/components/BsDocumentEditor/dom/docDomAnchor'

/** 链接交互依赖 */
export interface DocEditorLinkOptions {
  controller: DocEditorController
  state: DocEditorState
  readonly: boolean
}

/** 链接弹窗与气泡状态 */
export function useDocEditorLink(options: DocEditorLinkOptions) {
  const { controller, state, readonly } = options
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const [url, setUrl] = useState('')
  const [title, setTitle] = useState('')
  const [reference, setReference] = useState<VirtualElement | undefined>(undefined)
  const [bubbleOpen, setBubbleOpenState] = useState(false)
  const [bubbleReference, setBubbleReference] = useState<VirtualElement | undefined>(undefined)
  const bubbleHrefRef = useRef('')

  /** 气泡状态机只建一次：定时器与「当前链接」都留在它内部 */
  const bubble = useMemo(
    () =>
      createDocLinkBubble({
        setOpen: setBubbleOpenState,
        setReference: setBubbleReference,
        setHref: (next) => {
          bubbleHrefRef.current = next
        },
      }),
    [],
  )

  const info = readDocLinkSelection(state.doc, state.selection)

  /** 当前选区是否整体带链接 */
  const linkActive = info.linkActive

  /** 折叠光标落在链接内时也可以直接编辑 */
  const canCreateLink = info.canCreateLink

  /** 打开编辑弹窗：有链接时带出原地址，否则留空 */
  function openEditor(anchor?: HTMLElement | null) {
    if (readonly) return
    setEditing(linkActive)
    setUrl(info.href)
    setTitle('')
    const rect = anchor?.getBoundingClientRect()
    if (rect) setReference(docAnchorBelow(() => rect))
    setOpen(true)
  }

  /** 保存：地址为空视为取消链接 */
  function save() {
    setOpen(false)
    if (readonly) return
    applyDocLinkHref(controller, url)
  }

  function setBubbleOpen(next: boolean) {
    bubble.setOpen(next)
  }

  function remove() {
    bubble.close()
    setOpen(false)
    if (readonly) return
    controller.execute({ type: 'unsetMark', markType: 'link' })
  }

  function setLinkBubbleHovered(hovered: boolean) {
    bubble.setHovered(hovered)
  }

  function openBubbleLink() {
    if (bubbleHrefRef.current) {
      window.open(bubbleHrefRef.current, '_blank', 'noopener,noreferrer')
    }
  }

  function copyBubbleLink() {
    void copyTextToClipboard(bubbleHrefRef.current)
  }

  /** 插件形态：正文上悬停链接时展开气泡（纯展示，不消费事件） */
  const plugin: DocEditorPlugin = {
    name: 'docLinkBubble',
    priority: 200,
    mouseOver: (_ctx, event) => bubble.mouseOver(event),
    mouseOut: (_ctx, event) => bubble.mouseOut(event),
  }

  return {
    plugin,
    open,
    editing,
    title,
    url,
    reference,
    bubbleOpen,
    bubbleReference,
    linkActive,
    canCreateLink,
    setOpen,
    setTitle,
    setUrl,
    setBubbleOpen,
    openEditor,
    save,
    remove,
    setLinkBubbleHovered,
    openBubbleLink,
    copyBubbleLink,
  }
}
