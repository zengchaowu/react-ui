/**
 * 「/」斜杠菜单：查询解析、弹层定位与键盘选择。
 *
 * 条目与命中规则来自 shared（`createDocSlashItems` + `findDocSlashQuery` +
 * `resolveDocSlashKeydown`），这里只维护 React 侧的弹层状态与锚点位置。
 */
import { useMemo, useRef, useState } from 'react'
import type { MutableRefObject } from 'react'
import type { DocEditorController } from '@zengchaowu/shared/functions/editor/doc/createDocEditorController'
import type { DocEditorState } from '@zengchaowu/shared/functions/editor/doc/docEditorState'
import { docInlineText, getDocNode, sliceDocInline } from '@zengchaowu/shared/functions/editor/doc/docTree'
import { findDocSlashQuery } from '@zengchaowu/shared/functions/editor/findDocSlashQuery'
import { filterDocMenuItems } from '@zengchaowu/shared/functions/editor/filterDocMenuItems'
import { resolveDocSlashKeydown } from '@zengchaowu/shared/functions/editor/resolveDocSlashKeydown'
import { createDocSlashItems } from '@zengchaowu/shared/functions/editor/doc/docMenuItems'
import type { VirtualElement } from '@zengchaowu/ui-shared/components/CwPopup/types/state'
import type { DocEditorPlugin } from '@zengchaowu/ui-shared/components/BsDocumentEditor/plugins'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'
import { domFromDocPoint } from './useDocEditorDom'

/** 斜杠菜单依赖 */
export interface DocEditorSlashOptions {
  bodyRef: MutableRefObject<HTMLElement | null>
  controller: DocEditorController
  readonly: boolean
}

/** 斜杠菜单状态与动作 */
export function useDocEditorSlash(options: DocEditorSlashOptions) {
  const { bodyRef, controller, readonly } = options
  const t = useCommonDocEditorText()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const [reference, setReference] = useState<VirtualElement | undefined>(undefined)
  /** 查询覆盖的块内字符区间：执行条目时先把这段删掉 */
  const queryRangeRef = useRef<{ path: number[]; from: number; to: number } | null>(null)

  const allItems = useMemo(() => createDocSlashItems(t), [t])
  const items = useMemo(() => filterDocMenuItems(allItems, query), [allItems, query])

  /** 用光标位置给弹层做锚点 */
  function positionMenu(state: DocEditorState) {
    const root = bodyRef.current
    const point = state.selection.head
    if (!root) return
    const dom = domFromDocPoint(root, point)
    if (!dom) return
    const range = document.createRange()
    try {
      range.setStart(dom.node, dom.offset)
      range.setEnd(dom.node, dom.offset)
    } catch {
      return
    }
    const rect = range.getBoundingClientRect()
    setReference({
      getBoundingClientRect: () => new DOMRect(rect.left, rect.bottom, rect.width, 0),
    })
  }

  /** 每次状态变化后重新判定是否需要展开菜单 */
  function sync(state: DocEditorState) {
    if (readonly) {
      setOpen(false)
      return
    }
    const { doc, selection } = state
    const { anchor, head } = selection
    if (anchor.path.join(',') !== head.path.join(',') || anchor.offset !== head.offset) {
      setOpen(false)
      return
    }
    const node = getDocNode(doc, head.path)
    if (!node) {
      setOpen(false)
      return
    }
    const before = docInlineText(sliceDocInline(node.content, 0, head.offset))
    const hit = findDocSlashQuery(before)
    if (!hit) {
      setOpen(false)
      return
    }
    const matched = filterDocMenuItems(allItems, hit.query)
    if (!matched.length) {
      setOpen(false)
      return
    }
    setQuery(hit.query)
    queryRangeRef.current = {
      path: [...head.path],
      from: head.offset - (before.length - hit.start),
      to: head.offset,
    }
    positionMenu(state)
    setOpen(true)
    setActiveIndex(0)
  }

  /** 执行条目：先删掉「/查询」，再执行条目自带的命令 */
  function apply(itemId: string) {
    const item = items.find((entry) => entry.id === itemId)
    if (!item) return
    setOpen(false)
    const range = queryRangeRef.current
    queryRangeRef.current = null
    if (range) {
      controller.execute({
        type: 'deleteRange',
        selection: {
          anchor: { path: range.path, offset: range.from },
          head: { path: range.path, offset: range.to },
        },
      })
    }
    if (item.command) controller.execute(item.command)
  }

  /** 上下键 / 回车 / Esc；返回是否消费了该按键 */
  function handleKeydown(event: KeyboardEvent): boolean {
    if (!open) return false
    const action = resolveDocSlashKeydown(event.key, activeIndex, items.length)
    if (action.type === 'none') return false
    event.preventDefault()
    if (action.type === 'move') {
      setActiveIndex(action.index)
      return true
    }
    if (action.type === 'close') {
      setOpen(false)
      return true
    }
    const item = items[action.index]
    if (item) apply(item.id)
    return true
  }

  /**
   * 插件形态：斜杠菜单要先于基础输入插件拿到方向键 / 回车。
   *
   * 状态变化由运行时广播 `update`，这里从上下文取当次状态再判定是否展开菜单。
   */
  const plugin: DocEditorPlugin = {
    name: 'docSlashMenu',
    priority: 50,
    keydown: (_ctx, event) => handleKeydown(event),
    update: (ctx) => sync(ctx.getState()),
  }

  return {
    plugin,
    open,
    items,
    activeIndex,
    reference,
    setOpen,
    setActiveIndex,
    sync,
    apply,
    handleKeydown,
  }
}
