import { useCallback, useEffect, useRef, useState } from 'react'
import type { Editor } from '@zengchaowu/ui-shared-rich-text/core'
import type { VirtualElement } from '@zengchaowu/ui-shared/components/CwPopup/types/state'
import { normalizeDocumentLinkHref } from '@zengchaowu/shared/functions/url/normalizeDocumentLinkHref'
import { copyTextToClipboard } from '@zengchaowu/shared/functions/dom/copyTextToClipboard'
import { isDocumentLinkActive } from '@zengchaowu/ui-shared-rich-text/BsYjsDocumentEditor/link'
import { chainOf } from '@zengchaowu/ui-shared-rich-text/BsYjsDocumentEditor/commands'

/** 链接展示风格：正文内为普通链接，卡片样式暂未支持 */
export type BsDocumentLinkStyle = 'link' | 'card'

/** 取光标所在链接的完整文本（链接可能跨若干文本节点，按标记合并） */
function readLinkText(editor: Editor, pos: number): string {
  const { doc } = editor.state
  const ranges: Array<{ from: number; to: number }> = []
  doc.descendants((node, nodePos) => {
    if (!node.isText) return
    const linked = node.marks.some((mark) => mark.type.name === 'link')
    if (!linked) return
    const last = ranges[ranges.length - 1]
    if (last && last.to === nodePos) last.to = nodePos + node.nodeSize
    else ranges.push({ from: nodePos, to: nodePos + node.nodeSize })
  })
  const hit = ranges.find((range) => pos >= range.from && pos <= range.to)
  return hit ? doc.textBetween(hit.from, hit.to, ' ') : ''
}

const linkMarkOf = (href: string) => [{ type: 'link', attrs: { href } }]

/**
 * 链接的两处弹层交互：
 * - 编辑弹层：添加 / 编辑链接（标题、地址、风格），锚定选区或工具栏按钮；
 * - 链接浮条：光标落在链接上时提供打开 / 编辑 / 取消链接 / 风格切换。
 */
export function useDocumentLink(opts: { editor: Editor | null; readonly: boolean }) {
  const [linkOpen, setLinkOpen] = useState(false)
  const [linkReference, setLinkReference] = useState<VirtualElement>()
  const [linkTitle, setLinkTitle] = useState('')
  const [linkUrl, setLinkUrl] = useState('https://')
  const [linkStyle, setLinkStyle] = useState<BsDocumentLinkStyle>('link')
  const [linkEditing, setLinkEditing] = useState(false)

  const [bubbleOpen, setBubbleOpen] = useState(false)
  const [bubbleReference, setBubbleReference] = useState<VirtualElement>()
  const [bubbleHref, setBubbleHref] = useState('')

  const rangeRef = useRef({ from: 0, to: 0 })
  const linkOpenRef = useRef(linkOpen)
  linkOpenRef.current = linkOpen
  const optsRef = useRef(opts)
  optsRef.current = opts
  const bubbleAnchor = useRef<HTMLElement | null>(null)
  const bubblePendingAnchor = useRef<HTMLElement | null>(null)
  const bubbleOpenTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const bubbleCloseTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const cancelBubbleOpen = useCallback(() => {
    if (bubbleOpenTimer.current) clearTimeout(bubbleOpenTimer.current)
    bubbleOpenTimer.current = null
    bubblePendingAnchor.current = null
  }, [])

  const cancelBubbleClose = useCallback(() => {
    if (bubbleCloseTimer.current) clearTimeout(bubbleCloseTimer.current)
    bubbleCloseTimer.current = null
  }, [])

  const closeLinkBubble = useCallback(() => {
    cancelBubbleOpen()
    cancelBubbleClose()
    bubbleAnchor.current = null
    setBubbleOpen(false)
  }, [cancelBubbleOpen, cancelBubbleClose])

  const scheduleBubbleClose = useCallback(() => {
    cancelBubbleOpen()
    cancelBubbleClose()
    bubbleCloseTimer.current = setTimeout(closeLinkBubble, 180)
  }, [cancelBubbleOpen, cancelBubbleClose, closeLinkBubble])

  const setLinkBubbleHovered = useCallback((hovered: boolean) => {
    if (hovered) cancelBubbleClose()
    else scheduleBubbleClose()
  }, [cancelBubbleClose, scheduleBubbleClose])

  const linkAnchorOf = useCallback((event: { target: EventTarget | null }) => {
    if (!(event.target instanceof Element)) return null
    const anchor = event.target.closest('a[href]')
    if (!(anchor instanceof HTMLElement)) return null
    const editor = optsRef.current.editor
    return editor?.view.dom.contains(anchor) ? anchor : null
  }, [])

  /** hover 停留 300ms 后再打开，避免指针划过正文时浮条不断闪现 */
  const onLinkMouseOver = useCallback((event: { target: EventTarget | null }) => {
    const anchor = linkAnchorOf(event)
    if (!anchor || linkOpenRef.current) return
    cancelBubbleClose()
    if (anchor === bubbleAnchor.current && bubbleOpen) return
    if (anchor === bubblePendingAnchor.current && bubbleOpenTimer.current) return
    const href = anchor.getAttribute('href') ?? ''
    if (!href) return
    cancelBubbleOpen()
    bubblePendingAnchor.current = anchor
    bubbleOpenTimer.current = setTimeout(() => {
      bubbleOpenTimer.current = null
      bubblePendingAnchor.current = null
      if (!anchor.isConnected || linkOpenRef.current) return
      bubbleAnchor.current = anchor
      setBubbleHref(href)
      setBubbleReference({ getBoundingClientRect: () => anchor.getBoundingClientRect() })
      setBubbleOpen(true)
    }, 300)
  }, [bubbleOpen, cancelBubbleClose, cancelBubbleOpen, linkAnchorOf])

  const onLinkMouseOut = useCallback((event: { target: EventTarget | null; relatedTarget: EventTarget | null }) => {
    const anchor = linkAnchorOf(event)
    if (!anchor || (anchor !== bubbleAnchor.current && anchor !== bubblePendingAnchor.current)) return
    if (event.relatedTarget instanceof Node && anchor.contains(event.relatedTarget)) return
    scheduleBubbleClose()
  }, [linkAnchorOf, scheduleBubbleClose])

  useEffect(() => () => {
    cancelBubbleOpen()
    cancelBubbleClose()
  }, [cancelBubbleOpen, cancelBubbleClose])

  /** 用选区矩形作为弹层锚点（链接浮条 / 编辑弹层默认位置） */
  const selectionReference = useCallback((editor: Editor): VirtualElement => {
    const { from, to } = editor.state.selection
    return {
      getBoundingClientRect: () => {
        const start = editor.view.coordsAtPos(from)
        const end = editor.view.coordsAtPos(to)
        const left = Math.min(start.left, end.left)
        const right = Math.max(start.right, end.right)
        const top = Math.min(start.top, end.top)
        return new DOMRect(left, top, Math.max(right - left, 1), Math.max(start.bottom - top, 1))
      },
    }
  }, [])

  /** 链接浮条只跟随鼠标 hover：光标进入链接行时不再自动弹出，只负责收起残留浮条 */
  const syncLinkUi = useCallback(() => {
    if (linkOpenRef.current) {
      closeLinkBubble()
      return
    }
    if (bubbleAnchor.current?.isConnected && bubbleOpen) return
    closeLinkBubble()
  }, [closeLinkBubble, bubbleOpen])

  const openLinkEditor = useCallback((anchor?: HTMLElement | VirtualElement | null) => {
    const { editor, readonly } = optsRef.current
    if (!editor || readonly) return
    const hoveredAnchor = bubbleAnchor.current?.isConnected ? bubbleAnchor.current : null
    const hovered = hoveredAnchor
      ? {
          element: hoveredAnchor,
          from: editor.view.posAtDOM(hoveredAnchor, 0),
          to: editor.view.posAtDOM(hoveredAnchor, hoveredAnchor.childNodes.length),
        }
      : null
    const { from, to, empty } = editor.state.selection
    const selectionLinkActive = isDocumentLinkActive(editor)
    const href = hovered?.element.getAttribute('href') ??
      (selectionLinkActive ? ((editor.getAttributes('link').href as string | undefined) ?? '') : '')
    setLinkEditing(Boolean(href))
    setLinkTitle(
      hovered
        ? hovered.element.textContent ?? ''
        : empty
          ? href
            ? readLinkText(editor, from)
            : ''
          : editor.state.doc.textBetween(from, to, ' '),
    )
    setLinkUrl(href || 'https://')
    setLinkStyle('link')
    rangeRef.current = { from: hovered?.from ?? from, to: hovered?.to ?? to }
    setLinkReference(
      hovered
        ? { getBoundingClientRect: () => hovered.element.getBoundingClientRect() }
        : // 弹窗贴选区顶部展示：选中文本 / 光标在链接内时以选区为锚点，工具栏按钮只作兜底
          empty && !selectionLinkActive && anchor
          ? anchor
          : selectionReference(editor),
    )
    closeLinkBubble()
    setLinkOpen(true)
  }, [selectionReference, closeLinkBubble])

  const saveLink = useCallback(() => {
    const { editor, readonly } = optsRef.current
    if (!editor || readonly) return
    const href = normalizeDocumentLinkHref(linkUrl)
    if (!href) return
    const text = linkTitle.trim()
    const { from, to } = rangeRef.current

    if (linkEditing && from === to) {
      // 光标在已有链接内：只更新地址（标题编辑视为替换整段链接文本）
      if (text && text !== readLinkText(editor, from)) {
        editor
          .chain()
          .focus()
          .extendMarkRange('link')
          .insertContent({ type: 'text', text, marks: linkMarkOf(href) })
          .run()
      } else {
        chainOf(editor).extendMarkRange('link').setLink({ href }).run()
      }
    } else if (from !== to || text) {
      editor
        .chain()
        .focus()
        .insertContentAt(
          { from, to },
          { type: 'text', text: text || href, marks: linkMarkOf(href) },
        )
        .run()
    } else {
      editor
        .chain()
        .focus()
        .insertContent({ type: 'text', text: href, marks: linkMarkOf(href) })
        .run()
    }
    setLinkOpen(false)
  }, [linkUrl, linkTitle, linkEditing])

  const removeLink = useCallback(() => {
    const { editor, readonly } = optsRef.current
    if (!editor || readonly) return
    const { from: originalFrom, to: originalTo, empty } = editor.state.selection
    const caret = empty ? originalFrom : originalTo
    const hovered = bubbleAnchor.current?.isConnected ? bubbleAnchor.current : null
    const chain = hovered
      ? (() => {
          const from = editor.view.posAtDOM(hovered, 0)
          const to = editor.view.posAtDOM(hovered, hovered.childNodes.length)
          return chainOf(editor).setTextSelection({ from, to }).unsetLink()
        })()
      : chainOf(editor).extendMarkRange('link').unsetLink()
    chain.setTextSelection({ from: caret, to: caret }).run()
    setLinkOpen(false)
    closeLinkBubble()
  }, [closeLinkBubble])

  const openBubbleLink = useCallback(() => {
    if (bubbleHref) window.open(bubbleHref, '_blank', 'noopener')
  }, [bubbleHref])

  const copyBubbleLink = useCallback(() => {
    if (bubbleHref) void copyTextToClipboard(bubbleHref)
  }, [bubbleHref])

  return {
    linkOpen,
    linkReference,
    linkTitle,
    linkUrl,
    linkStyle,
    linkEditing,
    bubbleOpen,
    bubbleReference,
    setLinkOpen,
    setLinkTitle,
    setLinkUrl,
    setLinkStyle,
    setBubbleOpen,
    syncLinkUi,
    onLinkMouseOver,
    onLinkMouseOut,
    setLinkBubbleHovered,
    closeLinkBubble,
    openLinkEditor,
    saveLink,
    removeLink,
    openBubbleLink,
    copyBubbleLink,
  }
}
