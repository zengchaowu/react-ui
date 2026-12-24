import { useCallback, useEffect, useRef, useState } from 'react'
import type { CSSProperties, MutableRefObject, PointerEvent as ReactPointerEvent, RefObject } from 'react'
import type { DocDocument } from '@zengchaowu/shared/functions/editor/doc/docTypes'
import { getDocNode, isDocTextBlock } from '@zengchaowu/shared/functions/editor/doc/docTree'
import { DOC_TABLE_NODE } from '@zengchaowu/shared/functions/editor/doc/docTypes'
import { isDocTitlePath } from '@zengchaowu/shared/functions/editor/doc/docTitle'
import type { VirtualElement } from '@zengchaowu/ui-shared/components/CwPopup/types/state'
import {
  docElementBlockPath,
  DOC_BLOCK_HOVER_CLASS,
  readDocBlockFirstLineRect,
  resolveDocBlockHandlePlacement,
  resolveDocBlockHighlightElement,
  resolveDocHoveredBlockElement,
  resolveDocTopLevelBlockElement,
} from '@zengchaowu/ui-shared/components/BsDocumentEditor/dom/docBlockHandle'
import { DOC_VIRTUAL_SPACER_ATTR } from '@zengchaowu/ui-shared/components/BsDocumentEditor/dom/docDomVirtualization'
import {
  readDocBlockDropRects,
  resolveDocBlockDropTarget,
} from '@zengchaowu/ui-shared/components/BsDocumentEditor/dom/docBlockDrag'
import { closestOwnedDocPathElement, findDocBlockElement, isInsideNestedDocScope } from '@zengchaowu/ui-shared/components/BsDocumentEditor/dom/docDomMapping'
import { resolveDocBlockHandleIcon } from '@zengchaowu/ui-shared/components/BsDocumentEditor/menu/docBlockMenu'
import type { DocGlyphIconName } from '@zengchaowu/ui-shared/components/BsDocumentEditor/docGlyphIcons'

/** 胶囊尺寸：与参考稿的 35×22 一致，定位时用它把胶囊放到块左侧外 */
const HANDLE_WIDTH = 35
const HANDLE_GAP = 6
/** 指针离开正文后延迟收起胶囊的时长，留出跨过左侧空隙的时间 */
const HIDE_DELAY = 220
/** 拖动判定阈值：超过这个距离才算拖拽，否则仍按点击处理 */
const DRAG_THRESHOLD = 4

export interface DocEditorBlockHandleOptions {
  bodyRef: RefObject<HTMLElement | null>
  /** 正文外层（定位基准） */
  wrapRef: RefObject<HTMLElement | null>
  /** 胶囊元素：判断指针是否落在胶囊上（指针从正文移向胶囊要跨过一段空隙） */
  handleRef: RefObject<HTMLElement | null>
  doc: DocDocument
  readonly: boolean
  /** 正文首块是文档标题：标题块不出块手柄（不可拖走 / 不可删） */
  hasDocTitle?: boolean
  /** 是否正在拖选：拖选期间不出手柄，避免挡住选区的起始行 */
  selecting?: boolean
  /** 拖拽状态外置：窗口化要据此临时关掉（全量渲染才能拿到稳定的块下标） */
  draggingRef?: MutableRefObject<boolean>
  /** 拖拽结束：把顶层块移到块间槽位（0..块数） */
  onMoveBlock?: (fromIndex: number, toIndex: number) => void
}

function pathKeyOf(path: readonly number[]): string {
  return path.join('.')
}

/**
 * 块手柄（React 绑定）：指针悬停在文本块上时，在块左侧显示胶囊手柄。
 *
 * 命中与定位在 ui-shared 的 `dom/docBlockHandle` 里算好，这里只维护
 * 「当前指向哪一块 / 胶囊画在哪 / 菜单开没开」，菜单打开后胶囊钉在打开时那一块上。
 */
export function useDocEditorBlockHandle(options: DocEditorBlockHandleOptions) {
  const { bodyRef, wrapRef, handleRef } = options
  const [hoverPath, setHoverPath] = useState<number[] | null>(null)
  const [menuPath, setMenuPath] = useState<number[] | null>(null)
  const [menuOpen, setMenuOpenState] = useState(false)
  const [style, setStyle] = useState<CSSProperties>({})
  const [reference, setReference] = useState<VirtualElement | undefined>(undefined)
  /** 拖拽中：拖动胶囊重排顶层块 */
  const [dragging, setDragging] = useState(false)
  /** 拖拽指示线的纵坐标（相对正文外层）；null 表示不显示 */
  const [dropLineTop, setDropLineTop] = useState<number | null>(null)
  const localDraggingRef = useRef(false)
  const draggingRef = options.draggingRef ?? localDraggingRef
  /** 拖动起点（块下标 + 指针位置） */
  const dragStartRef = useRef<{ index: number; x: number; y: number } | null>(null)
  /** 当前拖拽落点槽位 */
  const dropIndexRef = useRef<number | null>(null)
  /** 拖动结束后的那一次 click 不再当点击处理 */
  const suppressClickRef = useRef(false)
  /** 重排回调：放 ref 里，避免拖拽监听因父组件每次渲染换函数而反复解绑 */
  const moveBlockRef = useRef(options.onMoveBlock)
  moveBlockRef.current = options.onMoveBlock

  /** 事件与延时回调里读最新值，避免闭包拿到旧状态 */
  const latest = useRef({ doc: options.doc, readonly: options.readonly, selecting: options.selecting === true, hasDocTitle: options.hasDocTitle === true, hoverPath, menuPath, menuOpen })
  latest.current = { doc: options.doc, readonly: options.readonly, selecting: options.selecting === true, hasDocTitle: options.hasDocTitle === true, hoverPath, menuPath, menuOpen }

  const path = menuOpen ? menuPath : hoverPath
  const icon: DocGlyphIconName = path && latest.current.doc
    ? resolveDocBlockHandleIcon(latest.current.doc, path)
    : 'paragraph'

  /** 离开后的延迟收起：留出指针跨过空隙的时间，避免胶囊刚出现就消失 */
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const clearHideTimer = useCallback(() => {
    if (hideTimer.current === null) return
    clearTimeout(hideTimer.current)
    hideTimer.current = null
  }, [])

  /** 延迟收起胶囊；菜单展开或正在拖拽时不收起 */
  const scheduleHide = useCallback(() => {
    if (latest.current.menuOpen || draggingRef.current) return
    clearHideTimer()
    hideTimer.current = setTimeout(() => {
      hideTimer.current = null
      if (!latest.current.menuOpen && !draggingRef.current) setHoverPath(null)
    }, HIDE_DELAY)
  }, [clearHideTimer, draggingRef])

  useEffect(() => clearHideTimer, [clearHideTimer])

  /** 当前被高亮的块元素（列表项取 `<li>`，普通块取自身） */
  const highlightedRef = useRef<HTMLElement | null>(null)

  /** 切换块 hover 高亮：直接操作 class，避免为此让整棵树重渲染 */
  const setHighlight = useCallback((element: HTMLElement | null) => {
    if (highlightedRef.current === element) return
    highlightedRef.current?.classList.remove(DOC_BLOCK_HOVER_CLASS)
    highlightedRef.current = element
    highlightedRef.current?.classList.add(DOC_BLOCK_HOVER_CLASS)
  }, [])

  /** 按块元素与正文外层矩形算胶囊位置 */
  const measure = useCallback(
    (element: HTMLElement, target: number[]) => {
      const wrap = wrapRef.current
      if (!wrap) return
      /** 列表项里的段落要贴整块的左边界，不能跟着列表缩进往里挪 */
      const topLevel = resolveDocTopLevelBlockElement(bodyRef.current, element)
      const node = getDocNode(latest.current.doc, target)
      const placement = resolveDocBlockHandlePlacement({
        block: element.getBoundingClientRect(),
        // 表格块按整块上沿对齐：量首行会让胶囊跟着第一格里的文字走
        firstLine: node?.type === DOC_TABLE_NODE ? null : readDocBlockFirstLineRect(element),
        wrap: wrap.getBoundingClientRect(),
        anchorLeft: topLevel.getBoundingClientRect().left,
        width: HANDLE_WIDTH,
        gap: HANDLE_GAP,
      })
      setStyle({ top: `${placement.top}px`, left: `${placement.left}px` })
      setHoverPath(target)
    },
    [bodyRef, wrapRef, setHighlight],
  )

  /**
   * 块背景高亮只在菜单展开时出现（hover 只出手柄胶囊）。
   *
   * 高亮挂在标题 / 段落的那一行上；列表项挂到 `<li>`，
   * 让底色连同左侧序号一起覆盖（序号由样式向左延伸）。
   */
  useEffect(() => {
    if (!menuOpen || !menuPath) {
      setHighlight(null)
      return
    }
    const element = findDocBlockElement(bodyRef.current ?? undefined, menuPath)
    setHighlight(element ? resolveDocBlockHighlightElement(element) : null)
  }, [menuOpen, menuPath, bodyRef, setHighlight])

  /** 切到只读时收掉手柄与高亮（只读下不应残留可交互提示） */
  useEffect(() => {
    if (options.readonly) setHoverPath(null)
  }, [options.readonly])

  useEffect(() => () => setHighlight(null), [setHighlight])

  /** 指针在正文上移动：文本块与表格块出手柄，其余块（图片等）有自己的选中工具条 */
  const onPointerMove = useCallback(
    (event: ReactPointerEvent) => {
      const state = latest.current
      if (state.readonly || state.selecting || state.menuOpen) return
      clearHideTimer()
      /**
       * 指针落在表格单元格里时回退到承载整张表格的外层块：
       * 单元格内是嵌套文档（有自己的列宽 / 行高工具条），但手柄仍属于整张表格。
       */
      const element = resolveDocHoveredBlockElement(bodyRef.current, event.target)
        ?? closestOwnedDocPathElement(event.target as Node, bodyRef.current)
      if (!element) {
        // 指针移到胶囊或正文留白上时保持现状，否则还没碰到胶囊它就被收掉了；
        // 只有进到嵌套文档（单元格内部再套表格）才收手柄
        if (isInsideNestedDocScope(event.target as Node, bodyRef.current)) setHoverPath(null)
        return
      }
      const nextPath = docElementBlockPath(element)
      if (!nextPath) return
      // 标题（正文首块）不参与块级操作：不出手柄，避免被拖走 / 删掉
      if (state.hasDocTitle && isDocTitlePath(state.doc, nextPath)) {
        setHoverPath(null)
        return
      }
      const node = getDocNode(state.doc, nextPath)
      if (!node || !(isDocTextBlock(node) || node.type === DOC_TABLE_NODE)) {
        setHoverPath(null)
        return
      }
      if (state.hoverPath && pathKeyOf(state.hoverPath) === pathKeyOf(nextPath)) return
      measure(element, nextPath)
    },
    [bodyRef, measure],
  )

  /** 指针离开正文外层：直接移进胶囊就不收起，否则延迟一小段再收（胶囊在正文左侧外） */
  const onPointerLeave = useCallback(
    (event?: ReactPointerEvent) => {
      if (latest.current.menuOpen) return
      const related = event?.relatedTarget
      if (related instanceof Node && handleRef.current?.contains(related)) {
        clearHideTimer()
        return
      }
      scheduleHide()
    },
    [handleRef, clearHideTimer, scheduleHide],
  )

  /** 指针进入胶囊：取消收起计时 */
  const onHandleEnter = useCallback(() => {
    clearHideTimer()
  }, [clearHideTimer])

  /** 指针离开胶囊：重新计时收起 */
  const onHandleLeave = useCallback(() => {
    scheduleHide()
  }, [scheduleHide])

  /** 拖动中更新落点与指示线 */
  const onDragPointerMove = useCallback(
    (event: PointerEvent) => {
      const start = dragStartRef.current
      if (!start) return
      if (!draggingRef.current) {
        if (Math.abs(event.clientY - start.y) <= DRAG_THRESHOLD) return
        draggingRef.current = true
        setDragging(true)
        clearHideTimer()
      }
      const wrap = wrapRef.current
      if (!wrap) return
      const blocks = readDocBlockDropRects(bodyRef.current, DOC_VIRTUAL_SPACER_ATTR)
      const target = resolveDocBlockDropTarget({ blocks, pointerY: event.clientY })
      if (!target) return
      dropIndexRef.current = target.index
      setDropLineTop(target.lineTop - wrap.getBoundingClientRect().top)
      event.preventDefault()
    },
    [bodyRef, wrapRef, draggingRef, clearHideTimer],
  )

  /** 拖动结束：有效落点才执行重排 */
  const onDragPointerUp = useCallback(() => {
    window.removeEventListener('pointermove', onDragPointerMove)
    window.removeEventListener('pointerup', onDragPointerUp)
    const start = dragStartRef.current
    const wasDragging = draggingRef.current
    const targetIndex = dropIndexRef.current
    dragStartRef.current = null
    dropIndexRef.current = null
    draggingRef.current = false
    setDragging(false)
    setDropLineTop(null)
    if (!wasDragging || !start || targetIndex === null) return
    suppressClickRef.current = true
    // 落点等于原位（插到自己前后）时不动
    if (targetIndex === start.index || targetIndex === start.index + 1) return
    moveBlockRef.current?.(start.index, targetIndex)
    /**
     * 手柄要跟到移动后的块上：块换了位置，旧路径已经指向别的块，
     * 这里先把路径改为新下标，等文档渲染完成后再由 doc 变化重新量一次坐标。
     */
    setHoverPath([targetIndex > start.index ? targetIndex - 1 : targetIndex])
    scheduleHide()
  }, [draggingRef, onDragPointerMove, scheduleHide])

  /** 按下胶囊：记录起点并挂拖拽监听（移动超过阈值才算拖拽） */
  const onHandlePointerDown = useCallback(
    (event: ReactPointerEvent) => {
      const current = latest.current.hoverPath
      if (!current || latest.current.readonly) return
      const index = current[0]
      if (!Number.isInteger(index)) return
      dragStartRef.current = { index: index as number, x: event.clientX, y: event.clientY }
      dropIndexRef.current = null
      window.addEventListener('pointermove', onDragPointerMove)
      window.addEventListener('pointerup', onDragPointerUp)
    },
    [onDragPointerMove, onDragPointerUp],
  )

  useEffect(
    () => () => {
      window.removeEventListener('pointermove', onDragPointerMove)
      window.removeEventListener('pointerup', onDragPointerUp)
    },
    [onDragPointerMove, onDragPointerUp],
  )

  /** 正文滚动 / 布局变化后重算位置；块已不在 DOM 里或滚出视口就收掉 */
  const refresh = useCallback(() => {
    const state = latest.current
    const current = state.menuOpen ? state.menuPath : state.hoverPath
    if (!current) return
    const element = findDocBlockElement(bodyRef.current ?? undefined, current)
    if (!element) {
      setHoverPath(null)
      if (state.menuOpen) setMenuOpenState(false)
      return
    }
    const rect = element.getBoundingClientRect()
    // 块滚出视口后弹层锚点没有意义，直接收起（胶囊本身也看不见了）
    if (rect.bottom < 0 || rect.top > window.innerHeight) {
      setHoverPath(null)
      if (state.menuOpen) setMenuOpenState(false)
      return
    }
    // 菜单打开时胶囊位置由弹层自己按活引用跟滚动重算，这里不再逐帧写样式
    if (state.menuOpen) return
    measure(element, current)
  }, [bodyRef, measure])

  /** 点击胶囊：把胶囊作为弹层锚点，菜单钉在那一块上 */
  const openMenu = useCallback(
    (handle: HTMLElement | null) => {
      // 拖动刚结束时浏览器还会补一个 click，这一下不能当成点击开菜单
      if (suppressClickRef.current) {
        suppressClickRef.current = false
        return
      }
      const current = latest.current.hoverPath
      if (!current || latest.current.readonly) return
      clearHideTimer()
      const anchor = handle ?? handleRef.current
      const snapshot = anchor?.getBoundingClientRect()
      /**
       * 锚点必须是「活引用」：每次定位都重新量胶囊的当前矩形。
       * 滚动时弹层会随 CwPopup 的 autoUpdate 重算位置，若用打开瞬间的快照，
       * 弹层就会停在原来的坐标上不跟内容走。
       */
      setReference({
        getBoundingClientRect: () => {
          const live = handleRef.current
          if (live && live.isConnected) return live.getBoundingClientRect()
          return snapshot ?? new DOMRect()
        },
      })
      setMenuPath([...current])
      setMenuOpenState(true)
    },
    [clearHideTimer, handleRef],
  )

  const setMenuOpen = useCallback((value: boolean) => {
    setMenuOpenState(value)
    if (!value) setMenuPath(null)
  }, [])

  /** 文档变化后：块被删除就关掉菜单；手柄还在就按新布局重新量一次坐标 */
  useEffect(() => {
    if (menuOpen && menuPath && !getDocNode(options.doc, menuPath)) {
      setMenuOpenState(false)
      setMenuPath(null)
      return
    }
    if (!hoverPath && !menuPath) return
    refresh()
  }, [options.doc, menuOpen, menuPath, hoverPath, refresh])

  return {
    path,
    visible: path !== null,
    style,
    icon,
    menuOpen,
    reference,
    dragging,
    /** 拖拽指示线的纵坐标（相对正文外层）；null 表示不显示 */
    dropLineTop,
    onPointerMove,
    onPointerLeave,
    onHandleEnter,
    onHandleLeave,
    onHandlePointerDown,
    refresh,
    openMenu,
    setMenuOpen,
  }
}
