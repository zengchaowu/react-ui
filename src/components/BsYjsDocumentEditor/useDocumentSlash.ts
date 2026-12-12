import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Editor } from '@zengchaowu/ui-shared-rich-text/core'
import type { Transaction } from '@zengchaowu/ui-shared-rich-text/pm-state'
import type { VirtualElement } from '@zengchaowu/ui-shared/components/CwPopup/types/state'
import { filterDocMenuItems } from '@zengchaowu/shared/functions/editor/filterDocMenuItems'
import { resolveDocSlashKeydown } from '@zengchaowu/shared/functions/editor/resolveDocSlashKeydown'
import { createDocumentSlashItems } from '@zengchaowu/ui-shared-rich-text/BsYjsDocumentEditor/slashItems'
import { findDocumentSlashQuery } from '@zengchaowu/ui-shared-rich-text/BsYjsDocumentEditor/slashQuery'
import { isLocalDocumentInput } from '@zengchaowu/ui-shared-rich-text/BsYjsDocumentEditor/localInput'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'
import type { BsDocumentSlashItem } from './types'

/**
 * 编辑器「/」菜单：光标处查询、弹层定位与键盘选择。
 * 条目与查询解析都在富文本内核，这里只维护 React 侧的响应式状态。
 */
export function useDocumentSlash(opts: { editor: Editor | null; readonly: boolean }) {
  const t = useCommonDocEditorText()

  const [slashOpen, setSlashOpen] = useState(false)
  const [slashQuery, setSlashQuery] = useState('')
  const [slashIndex, setSlashIndex] = useState(0)
  const [slashReference, setSlashReference] = useState<VirtualElement>()

  /** 命中 `/query` 的替换范围 */
  const slashRangeRef = useRef({ from: 0, to: 0 })
  /** 键盘事件回调读最新入参，避免闭包过期 */
  const optsRef = useRef(opts)
  optsRef.current = opts

  const slashItems = useMemo(() => createDocumentSlashItems(t), [t])
  const visibleItems = useMemo(
    () => filterDocMenuItems(slashItems, slashQuery),
    [slashItems, slashQuery],
  )

  // 对应 Vue watch(visibleItems)：过滤后索引越界时回收到最后一项
  useEffect(() => {
    setSlashIndex((prev) =>
      prev >= visibleItems.length ? Math.max(0, visibleItems.length - 1) : prev,
    )
  }, [visibleItems])

  const positionMenu = useCallback((editor: Editor) => {
    const from = slashRangeRef.current.from
    try {
      // 排版未就绪时 coordsAtPos 会抛错，此时保留上一次位置即可
      editor.view.coordsAtPos(from)
    } catch {
      return
    }
    setSlashReference({
      getBoundingClientRect: () => {
        const coords = editor.view.coordsAtPos(from)
        return new DOMRect(coords.left, coords.bottom, coords.right - coords.left, 0)
      },
    })
  }, [])

  /** 只有本地正文输入才重新判定斜杠命令；点击、移动光标和远端同步都只负责关闭 */
  const syncSlashMenu = useCallback((editor: Editor, transaction: Transaction) => {
    const hit = isLocalDocumentInput(transaction) && !optsRef.current.readonly
      ? findDocumentSlashQuery(editor)
      : null
    if (!hit) {
      setSlashOpen(false)
      return
    }
    slashRangeRef.current = { from: hit.from, to: hit.to }
    setSlashQuery(hit.query)
    setSlashOpen(true)
    setSlashIndex(0)
    // Vue nextTick 的等价：等状态落地后再定位
    requestAnimationFrame(() => positionMenu(editor))
  }, [positionMenu])

  const applySlashItem = useCallback((item: BsDocumentSlashItem) => {
    const editor = optsRef.current.editor
    if (!editor || optsRef.current.readonly) return
    const { from, to } = slashRangeRef.current
    editor.chain().focus().deleteRange({ from, to }).run()
    item.run(editor)
    setSlashOpen(false)
  }, [])

  /** 处理「/」菜单的上下键与回车，返回是否已消费该按键。 */
  const onSlashKeydown = useCallback(
    (ev: KeyboardEvent): boolean => {
      if (!slashOpen) return false
      const action = resolveDocSlashKeydown(ev.key, slashIndex, visibleItems.length)
      if (action.type === 'none') return false
      ev.preventDefault()
      if (action.type === 'move') {
        setSlashIndex(action.index)
      } else if (action.type === 'close') {
        setSlashOpen(false)
      } else {
        const item = visibleItems[action.index]
        if (item) applySlashItem(item)
      }
      return true
    },
    [slashOpen, visibleItems, slashIndex, applySlashItem],
  )

  return {
    slashOpen,
    slashIndex,
    slashQuery,
    slashReference,
    slashItems: visibleItems,
    syncSlashMenu,
    applySlashItem,
    setSlashOpen,
    setSlashIndex,
    onSlashKeydown,
  }
}
