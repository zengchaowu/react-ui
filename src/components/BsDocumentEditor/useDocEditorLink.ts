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
  readDocLinkDomSelection,
  readDocLinkSelection,
} from '@zengchaowu/ui-shared/components/BsDocumentEditor/link/docLink'
import { docAnchorElement } from '@zengchaowu/ui-shared/components/BsDocumentEditor/dom/docDomAnchor'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'
import { showMessage } from '../../utils/appMessage'

/** 链接交互依赖 */
export interface DocEditorLinkOptions {
  controller: DocEditorController
  state: DocEditorState
  readonly: boolean
}

/** 链接弹窗与气泡状态 */
export function useDocEditorLink(options: DocEditorLinkOptions) {
  const { controller, state, readonly } = options
  const t = useCommonDocEditorText()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const [url, setUrl] = useState('')
  const [title, setTitle] = useState('')
  const [reference, setReference] = useState<VirtualElement | undefined>(undefined)
  const [bubbleOpen, setBubbleOpenState] = useState(false)
  const [bubbleReference, setBubbleReference] = useState<VirtualElement | undefined>(undefined)
  const bubbleHrefRef = useRef('')
  const bubbleAnchorRef = useRef<HTMLAnchorElement | null>(null)

  /** 气泡状态机只建一次：定时器与「当前链接」都留在它内部 */
  const bubble = useMemo(
    () =>
      createDocLinkBubble({
        setOpen: setBubbleOpenState,
        setReference: setBubbleReference,
        setHref: (next) => {
          bubbleHrefRef.current = next
        },
        setAnchor: (next) => {
          bubbleAnchorRef.current = next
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
  function openEditor(anchor?: HTMLElement | VirtualElement | null) {
    if (readonly) return
    setEditing(linkActive)
    setUrl(info.href)
    setTitle('')
    // 从悬停气泡点「编辑」时先收起气泡，避免两个浮层叠在同一个链接上
    bubble.close()
    if (anchor) {
      if ('nodeType' in anchor) {
        const rect = anchor.getBoundingClientRect()
        setReference(docAnchorElement(() => rect))
      } else {
        setReference(anchor)
      }
    } else if (!reference && bubbleReference) {
      setReference(bubbleReference)
    }
    setOpen(true)
  }

  function resolveBubbleLinkSelection() {
    return readDocLinkDomSelection(controller.getState().doc, bubbleAnchorRef.current)
  }

  /** 从悬停气泡进入编辑：先把选区落到悬停链接的完整范围，再带出它的地址 */
  function editBubbleLink() {
    if (readonly) return
    const selection = resolveBubbleLinkSelection()
    if (selection) controller.execute({ type: 'setSelection', selection })
    setEditing(selection ? true : linkActive)
    setUrl(selection ? bubbleHrefRef.current : info.href)
    setTitle('')
    bubble.close()
    if (bubbleReference) setReference(bubbleReference)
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
    if (!info.linkActive) return
    controller.execute({ type: 'unsetMark', markType: 'link' })
    showMessage(t('commonDocEditor.linkRemoved'), 'success')
  }

  /** 从悬停气泡取消链接：作用在悬停链接的完整范围，而不是当前光标选区 */
  function removeBubbleLink() {
    if (readonly) return
    const selection = resolveBubbleLinkSelection()
    if (!selection) {
      remove()
      return
    }
    bubble.close()
    setOpen(false)
    controller.execute({ type: 'setSelection', selection })
    controller.execute({ type: 'unsetMark', markType: 'link' })
    showMessage(t('commonDocEditor.linkRemoved'), 'success')
  }

  function setLinkBubbleHovered(hovered: boolean) {
    bubble.setHovered(hovered)
  }

  function openBubbleLink() {
    if (bubbleHrefRef.current) {
      window.open(bubbleHrefRef.current, '_blank', 'noopener,noreferrer')
    }
  }

  async function copyBubbleLink() {
    const href = bubbleHrefRef.current
    if (!href) return
    const ok = await copyTextToClipboard(href)
    showMessage(
      ok ? t('commonDocEditor.linkCopied') : t('commonDocEditor.linkCopyFailed'),
      ok ? 'success' : 'error',
    )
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
    editBubbleLink,
    save,
    remove,
    removeBubbleLink,
    setLinkBubbleHovered,
    openBubbleLink,
    copyBubbleLink,
  }
}
