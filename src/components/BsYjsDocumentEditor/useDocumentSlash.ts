import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Editor } from '@zengchaowu/ui-shared-rich-text/core'
import type { VirtualElement } from '@zengchaowu/ui-shared/components/CwPopup/types/state'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'
import { chainOf } from './commands'
import type { BsDocumentSlashItem } from './types'

/** 当前文本块是否处于 `/query` 斜杠命令态 */
function getSlashQuery(editor: Editor): { from: number; to: number; query: string } | null {
  const { state } = editor
  const { $from } = state.selection
  if (!$from.parent.isTextblock) return null
  const parentStart = $from.start()
  const textBefore = $from.parent.textBetween(0, $from.parentOffset, undefined, '\ufffc')
  const match = /(^|\s)\/([^\n]*)$/.exec(textBefore)
  if (!match) return null
  const slashLocal = match.index + match[1]!.length
  return { from: parentStart + slashLocal, to: $from.pos, query: match[2] ?? '' }
}

function filterSlashItems(items: BsDocumentSlashItem[], query: string): BsDocumentSlashItem[] {
  const q = query.trim().toLowerCase()
  if (!q) return items
  return items.filter((item) => {
    if (item.label.toLowerCase().includes(q)) return true
    if (item.description.toLowerCase().includes(q)) return true
    return item.keywords.some((k) => k.toLowerCase().includes(q))
  })
}

/**
 * 编辑器「/」菜单：光标处查询、弹层定位与键盘选择。
 * 菜单项文案走组件库 i18n，宿主无需传。
 */
export function useDocumentSlash(opts: { editor: Editor | null; readonly: boolean }) {
  const t = useCommonDocEditorText()

  const [slashOpen, setSlashOpen] = useState(false)
  const [slashQuery, setSlashQuery] = useState('')
  const [slashIndex, setSlashIndex] = useState(0)
  const [slashReference, setSlashReference] = useState<VirtualElement>()

  /** 命中 `/query` 的替换范围（对应 Vue 里的 slashFrom / slashTo） */
  const slashRangeRef = useRef({ from: 0, to: 0 })
  /** 键盘事件回调读最新入参，避免闭包过期 */
  const optsRef = useRef(opts)
  optsRef.current = opts

  const slashItems = useMemo<BsDocumentSlashItem[]>(
    () => [
      {
        id: 'paragraph',
        label: t('commonDocEditor.slashParagraph'),
        description: t('commonDocEditor.slashParagraphDesc'),
        keywords: ['text', 'paragraph', 'p'],
        run: (editor) => editor.chain().focus().setParagraph().run(),
      },
      {
        id: 'h1',
        label: t('commonDocEditor.slashHeading1'),
        description: t('commonDocEditor.slashHeading1Desc'),
        keywords: ['h1', 'heading'],
        run: (editor) => editor.chain().focus().toggleHeading({ level: 1 }).run(),
      },
      {
        id: 'h2',
        label: t('commonDocEditor.slashHeading2'),
        description: t('commonDocEditor.slashHeading2Desc'),
        keywords: ['h2', 'heading'],
        run: (editor) => editor.chain().focus().toggleHeading({ level: 2 }).run(),
      },
      {
        id: 'h3',
        label: t('commonDocEditor.slashHeading3'),
        description: t('commonDocEditor.slashHeading3Desc'),
        keywords: ['h3', 'heading'],
        run: (editor) => editor.chain().focus().toggleHeading({ level: 3 }).run(),
      },
      {
        id: 'bullet',
        label: t('commonDocEditor.slashBullet'),
        description: t('commonDocEditor.slashBulletDesc'),
        keywords: ['ul', 'bullet', 'list'],
        run: (editor) => editor.chain().focus().toggleBulletList().run(),
      },
      {
        id: 'ordered',
        label: t('commonDocEditor.slashOrdered'),
        description: t('commonDocEditor.slashOrderedDesc'),
        keywords: ['ol', 'ordered', 'list', 'number'],
        run: (editor) => editor.chain().focus().toggleOrderedList().run(),
      },
      {
        id: 'task',
        label: t('commonDocEditor.slashTask'),
        description: t('commonDocEditor.slashTaskDesc'),
        keywords: ['todo', 'task', 'checklist'],
        run: (editor) => chainOf(editor).toggleTaskList().run(),
      },
      {
        id: 'quote',
        label: t('commonDocEditor.slashQuote'),
        description: t('commonDocEditor.slashQuoteDesc'),
        keywords: ['quote', 'blockquote'],
        run: (editor) => editor.chain().focus().toggleBlockquote().run(),
      },
      {
        id: 'code',
        label: t('commonDocEditor.slashCode'),
        description: t('commonDocEditor.slashCodeDesc'),
        keywords: ['code', 'codeblock'],
        run: (editor) => editor.chain().focus().toggleCodeBlock().run(),
      },
      {
        id: 'hr',
        label: t('commonDocEditor.slashDivider'),
        description: t('commonDocEditor.slashDividerDesc'),
        keywords: ['hr', 'divider', 'separator'],
        run: (editor) => editor.chain().focus().setHorizontalRule().run(),
      },
    ],
    [t],
  )

  const visibleItems = useMemo(
    () => filterSlashItems(slashItems, slashQuery),
    [slashItems, slashQuery],
  )

  // 对应 Vue watch(visibleItems)：过滤后索引越界时回收到最后一项
  useEffect(() => {
    setSlashIndex((prev) =>
      prev >= visibleItems.length ? Math.max(0, visibleItems.length - 1) : prev,
    )
  }, [visibleItems])

  function positionMenu(editor: Editor, pos: number) {
    try {
      editor.view.coordsAtPos(pos)
      setSlashReference({
        getBoundingClientRect: () => {
          const coords = editor.view.coordsAtPos(slashRangeRef.current.from)
          return new DOMRect(coords.left, coords.bottom, coords.right - coords.left, 0)
        },
      })
    } catch {
      // 编辑器尚未完成排版时拿不到坐标，保持上一次位置即可
    }
  }

  const syncSlashMenu = useCallback((editor: Editor) => {
    if (optsRef.current.readonly) {
      setSlashOpen(false)
      return
    }
    const hit = getSlashQuery(editor)
    if (!hit) {
      setSlashOpen(false)
      return
    }
    slashRangeRef.current = { from: hit.from, to: hit.to }
    setSlashQuery(hit.query)
    setSlashOpen(true)
    setSlashIndex(0)
    // Vue nextTick 的等价：等状态落地后再定位
    requestAnimationFrame(() => positionMenu(editor, hit.from))
  }, [])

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
      const items = visibleItems
      if (!items.length) return false
      if (ev.key === 'ArrowDown') {
        ev.preventDefault()
        setSlashIndex((prev) => (prev + 1) % items.length)
        return true
      }
      if (ev.key === 'ArrowUp') {
        ev.preventDefault()
        setSlashIndex((prev) => (prev - 1 + items.length) % items.length)
        return true
      }
      if (ev.key === 'Enter') {
        ev.preventDefault()
        const item = items[slashIndex]
        if (item) applySlashItem(item)
        return true
      }
      if (ev.key === 'Escape') {
        ev.preventDefault()
        setSlashOpen(false)
        return true
      }
      return false
    },
    [slashOpen, visibleItems, slashIndex, applySlashItem],
  )

  return {
    slashOpen,
    slashIndex,
    slashReference,
    slashItems: visibleItems,
    syncSlashMenu,
    applySlashItem,
    setSlashOpen,
    setSlashIndex,
    onSlashKeydown,
  }
}