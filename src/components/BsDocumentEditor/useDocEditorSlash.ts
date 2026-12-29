/**
 * 「/」斜杠菜单（React 绑定）：查询解析、弹层定位与键盘选择。
 *
 * 条目与命中规则来自 shared（`createDocSlashItems` / `resolveDocSlashKeydown`）与
 * ui-shared 的 `slash/docSlash`，这里只维护 React 侧的弹层状态与锚点位置。
 */
import { useMemo, useRef, useState } from 'react'
import type { MutableRefObject } from 'react'
import type { DocEditorController } from '@zengchaowu/shared/functions/editor/doc/createDocEditorController'
import type { DocEditorState } from '@zengchaowu/shared/functions/editor/doc/docEditorState'
import { resolveDocSlashKeydown } from '@zengchaowu/shared/functions/editor/resolveDocSlashKeydown'
import { filterDocMenuItems } from '@zengchaowu/shared/functions/editor/filterDocMenuItems'
import {
  createDocSlashItems,
  type DocMenuItemAction,
} from '@zengchaowu/shared/functions/editor/doc/docMenuItems'
import type { VirtualElement } from '@zengchaowu/ui-shared/components/CwPopup/types/state'
import type { DocEditorPlugin } from '@zengchaowu/ui-shared/components/BsDocumentEditor/plugins'
import {
  applyDocSlashItem,
  resolveDocSlashMenu,
  type DocSlashQueryRange,
} from '@zengchaowu/ui-shared/components/BsDocumentEditor/slash/docSlash'
import { docAnchorAtPoint } from '@zengchaowu/ui-shared/components/BsDocumentEditor/dom/docDomAnchor'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'

/** 斜杠菜单依赖 */
export interface DocEditorSlashOptions {
  bodyRef: MutableRefObject<HTMLElement | null>
  controller: DocEditorController
  readonly: boolean
  /** 宿主是否有图片上传能力：有则在斜杠菜单里显示图片条目 */
  hasImage?: boolean
  /** 宿主是否有附件上传能力：有则在斜杠菜单里显示附件条目 */
  hasFile?: boolean
  /** 宿主是否注入跨文档引用来源端口：有则显示引用块条目 */
  hasRefBlock?: boolean
  /** 宿主是否提供表格插入能力 */
  hasTable?: boolean
  /** 宿主是否提供链接弹窗能力 */
  hasLink?: boolean
  /** 宿主是否提供素材库加载能力 */
  hasAssetLibrary?: boolean
  /** 宿主是否注入跨文档同步组端口 */
  hasSyncGroup?: boolean
  /** 条目需要宿主能力（如图片上传）时回调 */
  onAction?: (action: DocMenuItemAction) => void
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
  const queryRangeRef = useRef<DocSlashQueryRange | null>(null)

  const allItems = useMemo(
    () =>
      createDocSlashItems(t, {
        hasImage: options.hasImage,
        hasFile: options.hasFile,
        hasRefBlock: options.hasRefBlock,
        hasTable: options.hasTable,
        hasLink: options.hasLink,
        hasAssetLibrary: options.hasAssetLibrary,
        hasSyncGroup: options.hasSyncGroup,
      }),
    [
      options.hasImage,
      options.hasFile,
      options.hasRefBlock,
      options.hasTable,
      options.hasLink,
      options.hasAssetLibrary,
      options.hasSyncGroup,
      t,
    ],
  )
  const items = useMemo(() => filterDocMenuItems(allItems, query), [allItems, query])

  /** 用光标位置给弹层做锚点 */
  function positionMenu(state: DocEditorState) {
    const anchor = docAnchorAtPoint(bodyRef.current, state.selection.head)
    if (anchor) setReference(anchor)
  }

  /** 每次状态变化后重新判定是否需要展开菜单 */
  function sync(state: DocEditorState) {
    if (readonly) {
      setOpen(false)
      return
    }
    const match = resolveDocSlashMenu(state.doc, state.selection, allItems)
    if (!match) {
      setOpen(false)
      return
    }
    setQuery(match.query)
    queryRangeRef.current = match.range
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
    applyDocSlashItem({ controller, item, range, onAction: options.onAction })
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
