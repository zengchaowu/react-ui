import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Editor } from '@zengchaowu/ui-shared-rich-text/core'
import type { VirtualElement } from '@zengchaowu/ui-shared/components/CwPopup/types/state'
import { findDocSlashQuery } from '@zengchaowu/shared/functions/editor/findDocSlashQuery'
import { filterDocMenuItems } from '@zengchaowu/shared/functions/editor/filterDocMenuItems'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'
import { chainOf } from './commands'
import type { BsDocumentSlashItem } from './types'

const HEADING_LABEL_KEYS = [
  'commonDocEditor.slashHeading1',
  'commonDocEditor.slashHeading2',
  'commonDocEditor.slashHeading3',
  'commonDocEditor.slashHeading4',
  'commonDocEditor.slashHeading5',
  'commonDocEditor.slashHeading6',
] as const
const HEADING_DESC_KEYS = [
  'commonDocEditor.slashHeading1Desc',
  'commonDocEditor.slashHeading2Desc',
  'commonDocEditor.slashHeading3Desc',
  'commonDocEditor.slashHeading4Desc',
  'commonDocEditor.slashHeading5Desc',
  'commonDocEditor.slashHeading6Desc',
] as const
const HEADING_ICONS = [
  'block-h1',
  'block-h2',
  'block-h3',
  'block-h4',
  'block-h5',
  'block-h6',
] as const

/** 当前文本块是否处于 `/query` 斜杠命令态 */
function getSlashQuery(editor: Editor): { from: number; to: number; query: string } | null {
  const { state } = editor
  const { $from } = state.selection
  if (!$from.parent.isTextblock) return null
  const textBefore = $from.parent.textBetween(0, $from.parentOffset, undefined, '\ufffc')
  const hit = findDocSlashQuery(textBefore)
  if (!hit) return null
  return { from: $from.start() + hit.start, to: $from.pos, query: hit.query }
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
        icon: 'block-paragraph',
        hint: '/p',
        run: (editor) => editor.chain().focus().setParagraph().run(),
      },
      ...[1, 2, 3, 4, 5, 6].map((level) => ({
        id: `h${level}`,
        label: t(HEADING_LABEL_KEYS[level - 1]!),
        description: t(HEADING_DESC_KEYS[level - 1]!),
        keywords: [`h${level}`, 'heading'],
        icon: HEADING_ICONS[level - 1]!,
        hint: `/h${level}`,
        run: (editor: Editor) =>
          editor.chain().focus().toggleHeading({ level: level as 1 }).run(),
      })),
      {
        id: 'bullet',
        label: t('commonDocEditor.slashBullet'),
        description: t('commonDocEditor.slashBulletDesc'),
        keywords: ['ul', 'bullet', 'list'],
        icon: 'bullet-list',
        hint: '/ul',
        run: (editor) => editor.chain().focus().toggleBulletList().run(),
      },
      {
        id: 'ordered',
        label: t('commonDocEditor.slashOrdered'),
        description: t('commonDocEditor.slashOrderedDesc'),
        keywords: ['ol', 'ordered', 'list', 'number'],
        icon: 'ordered-list',
        hint: '/ol',
        run: (editor) => editor.chain().focus().toggleOrderedList().run(),
      },
      {
        id: 'task',
        label: t('commonDocEditor.slashTask'),
        description: t('commonDocEditor.slashTaskDesc'),
        keywords: ['todo', 'task', 'checklist'],
        icon: 'task-list',
        hint: '/todo',
        run: (editor) => chainOf(editor).toggleTaskList().run(),
      },
      {
        id: 'quote',
        label: t('commonDocEditor.slashQuote'),
        description: t('commonDocEditor.slashQuoteDesc'),
        keywords: ['quote', 'blockquote'],
        icon: 'quote',
        hint: '/quote',
        run: (editor) => editor.chain().focus().toggleBlockquote().run(),
      },
      {
        id: 'code',
        label: t('commonDocEditor.slashCode'),
        description: t('commonDocEditor.slashCodeDesc'),
        keywords: ['code', 'codeblock'],
        icon: 'code',
        hint: '/code',
        run: (editor) => editor.chain().focus().toggleCodeBlock().run(),
      },
      {
        id: 'hr',
        label: t('commonDocEditor.slashDivider'),
        description: t('commonDocEditor.slashDividerDesc'),
        keywords: ['hr', 'divider', 'separator'],
        icon: 'divider',
        hint: '/hr',
        run: (editor) => editor.chain().focus().setHorizontalRule().run(),
      },
    ],
    [t],
  )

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