/**
 * 文档链接：工具栏弹窗与正文里的链接气泡。
 *
 * 链接在模型里就是 `link` mark（attrs.href），所以这里只做三件事：
 * 读当前选区是否在链接上、把弹窗输入写回 mark、把气泡锚到鼠标所在的那个 `<a>` 上。
 */
import { useRef, useState } from 'react'
import type { DocEditorController } from '@zengchaowu/shared/functions/editor/doc/createDocEditorController'
import type { DocEditorState } from '@zengchaowu/shared/functions/editor/doc/docEditorState'
import { docMarkAttrs } from '@zengchaowu/shared/functions/editor/doc/docMarks'
import { isSameDocPoint } from '@zengchaowu/shared/functions/editor/doc/docPoint'
import { copyTextToClipboard } from '@zengchaowu/shared/functions/dom/copyTextToClipboard'
import type { VirtualElement } from '@zengchaowu/ui-shared/components/CwPopup/types/state'
import type { DocEditorPlugin } from '@zengchaowu/ui-shared/components/BsDocumentEditor/plugins'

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
  const bubbleHoveredRef = useRef(false)
  const activeAnchorRef = useRef<HTMLAnchorElement | null>(null)
  const bubbleHideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  function clearBubbleHideTimer() {
    if (bubbleHideTimerRef.current != null) {
      clearTimeout(bubbleHideTimerRef.current)
      bubbleHideTimerRef.current = null
    }
  }

  /** 离开链接 / 气泡后延迟收起，留出穿过间隙进入气泡的时间，避免刚移过去就消失 */
  function scheduleBubbleHide(delay = 160) {
    clearBubbleHideTimer()
    bubbleHideTimerRef.current = setTimeout(() => {
      bubbleHideTimerRef.current = null
      if (bubbleHoveredRef.current) return
      activeAnchorRef.current = null
      setBubbleOpenState(false)
    }, delay)
  }

  /** 当前选区是否整体带链接 */
  const attrs = docMarkAttrs(state.doc, state.selection, 'link')
  const linkActive = Boolean(attrs?.href)

  /** 折叠光标落在链接内时也可以直接编辑 */
  const canCreateLink = !isSameDocPoint(state.selection.anchor, state.selection.head) || linkActive

  const currentHref = (): string => (typeof attrs?.href === 'string' ? attrs.href : '')

  /** 打开编辑弹窗：有链接时带出原地址，否则留空 */
  function openEditor(anchor?: HTMLElement | null) {
    if (readonly) return
    setEditing(linkActive)
    setUrl(currentHref())
    setTitle('')
    const rect = anchor?.getBoundingClientRect()
    if (rect) {
      setReference({
        getBoundingClientRect: () => new DOMRect(rect.left, rect.bottom, rect.width, 0),
      })
    }
    setOpen(true)
  }

  /** 保存：地址为空视为取消链接 */
  function save() {
    setOpen(false)
    if (readonly) return
    const href = url.trim()
    if (!href) {
      controller.execute({ type: 'unsetMark', markType: 'link' })
      return
    }
    controller.execute({ type: 'setMark', mark: { type: 'link', attrs: { href } } })
  }

  function setBubbleOpen(next: boolean) {
    clearBubbleHideTimer()
    if (!next) activeAnchorRef.current = null
    setBubbleOpenState(next)
  }

  function remove() {
    clearBubbleHideTimer()
    activeAnchorRef.current = null
    setOpen(false)
    setBubbleOpenState(false)
    if (readonly) return
    controller.execute({ type: 'unsetMark', markType: 'link' })
  }

  /** 鼠标移到正文链接上：把气泡锚到该 `<a>` */
  function onLinkMouseOver(event: MouseEvent) {
    const target = event.target
    if (!(target instanceof HTMLElement)) return
    const anchor = target.closest('a[href]')
    if (!(anchor instanceof HTMLAnchorElement)) return
    clearBubbleHideTimer()
    // 在同一个链接内部的子元素间移动时不重置锚点与引用，避免气泡反复重定位闪烁
    if (activeAnchorRef.current === anchor && bubbleOpen) return
    activeAnchorRef.current = anchor
    bubbleHrefRef.current = anchor.getAttribute('href') ?? ''
    setBubbleReference({
      getBoundingClientRect: () => {
        const rect = anchor.getBoundingClientRect()
        return new DOMRect(rect.left, rect.bottom, rect.width, 0)
      },
    })
    setBubbleOpenState(true)
  }

  function onLinkMouseOut(event?: MouseEvent) {
    const related = event?.relatedTarget
    if (related instanceof Node) {
      // 仍在当前链接内部（例如从链接里的一个子元素移到另一个）不收起
      if (activeAnchorRef.current?.contains(related)) return
      // 直接进入气泡内部时不收起
      if (related instanceof Element && related.closest('[data-doc-link-bubble]')) return
    }
    if (bubbleHoveredRef.current) return
    scheduleBubbleHide()
  }

  function setLinkBubbleHovered(hovered: boolean) {
    clearBubbleHideTimer()
    bubbleHoveredRef.current = hovered
    if (hovered) return
    scheduleBubbleHide()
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
    mouseOver: (_ctx, event) => onLinkMouseOver(event),
    mouseOut: (_ctx, event) => onLinkMouseOut(event),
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
    onLinkMouseOver,
    onLinkMouseOut,
    setLinkBubbleHovered,
    openBubbleLink,
    copyBubbleLink,
  }
}
