import { useCallback, useMemo, useRef, useState } from 'react'
import type { Editor } from '@zengchaowu/ui-shared-rich-text/core'
import type { VirtualElement } from '@zengchaowu/ui-shared/components/CwPopup/types/state'
import type { BsDocumentInsertHandlers } from '@zengchaowu/ui-shared/components/BsYjsDocumentEditor/types'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'
import { chainOf } from './commands'
import type { BsDocumentInsertItem } from './types'

const HEADING_LABEL_KEYS = [
  'commonDocEditor.heading1',
  'commonDocEditor.heading2',
  'commonDocEditor.heading3',
  'commonDocEditor.heading4',
  'commonDocEditor.heading5',
  'commonDocEditor.heading6',
] as const
const HEADING_ICONS = [
  'block-h1',
  'block-h2',
  'block-h3',
  'block-h4',
  'block-h5',
  'block-h6',
] as const

/**
 * 工具栏「插入」面板：与「/」文本菜单分离，按钉钉文档的分类列出插入项。
 * 图片 / 表格依赖宿主的站点能力（上传链路、自定义节点），由 `state.insert` 注入；
 * 未注入或尚未实现的条目统一置灰并标注「即将支持」。
 */
export function useDocumentInsert(opts: {
  editor: Editor | null
  readonly: boolean
  handlers?: BsDocumentInsertHandlers
  onLink: () => void
}) {
  const t = useCommonDocEditorText()

  const [insertOpen, setInsertOpen] = useState(false)
  const [insertReference, setInsertReference] = useState<VirtualElement>()

  const optsRef = useRef(opts)
  optsRef.current = opts

  const exec = useCallback((fn: (editor: Editor) => void) => {
    const { editor, readonly } = optsRef.current
    if (!editor || readonly) return
    fn(editor)
  }, [])

  const items = useMemo<BsDocumentInsertItem[]>(() => {
    const handlers = opts.handlers
    return [
      // 基础：文本编辑，全部可用（与「/」菜单能力一致）
      {
        id: 'paragraph',
        group: 'basic',
        icon: 'block-paragraph',
        label: t('commonDocEditor.paragraph'),
        run: () => exec((editor) => editor.chain().focus().setParagraph().run()),
      },
      ...[1, 2, 3, 4, 5, 6].map((level) => ({
        id: `h${level}`,
        group: 'basic' as const,
        icon: HEADING_ICONS[level - 1]!,
        label: t(HEADING_LABEL_KEYS[level - 1]!),
        run: () =>
          exec((editor) =>
            editor.chain().focus().toggleHeading({ level: level as 1 }).run(),
          ),
      })),
      {
        id: 'link',
        group: 'basic',
        icon: 'link',
        label: t('commonDocEditor.link'),
        run: () => {
          if (optsRef.current.readonly) return
          optsRef.current.onLink()
        },
      },
      {
        id: 'bullet',
        group: 'basic',
        icon: 'bullet-list',
        label: t('commonDocEditor.bulletList'),
        run: () => exec((editor) => editor.chain().focus().toggleBulletList().run()),
      },
      {
        id: 'ordered',
        group: 'basic',
        icon: 'ordered-list',
        label: t('commonDocEditor.orderedList'),
        run: () => exec((editor) => editor.chain().focus().toggleOrderedList().run()),
      },
      {
        id: 'task',
        group: 'basic',
        icon: 'task-list',
        label: t('commonDocEditor.taskList'),
        run: () => exec((editor) => chainOf(editor).toggleTaskList().run()),
      },
      {
        id: 'quote',
        group: 'basic',
        icon: 'quote',
        label: t('commonDocEditor.blockquote'),
        run: () => exec((editor) => editor.chain().focus().toggleBlockquote().run()),
      },
      {
        id: 'code',
        group: 'basic',
        icon: 'code',
        label: t('commonDocEditor.codeBlock'),
        run: () => exec((editor) => editor.chain().focus().toggleCodeBlock().run()),
      },
      {
        id: 'divider',
        group: 'basic',
        icon: 'divider',
        label: t('commonDocEditor.slashDivider'),
        run: () => exec((editor) => editor.chain().focus().setHorizontalRule().run()),
      },

      // 通用
      {
        id: 'image',
        group: 'general',
        icon: 'image',
        label: t('commonDocEditor.insertImage'),
        hint: '/tp',
        disabled: !handlers?.image,
        run: handlers?.image,
      },
      {
        id: 'table',
        group: 'general',
        icon: 'table',
        label: t('commonDocEditor.insertTable'),
        disabled: !handlers?.table,
      },
      {
        id: 'file',
        group: 'general',
        icon: 'file',
        label: t('commonDocEditor.insertFile'),
        disabled: true,
      },
      {
        id: 'sync-block',
        group: 'general',
        icon: 'redo',
        label: t('commonDocEditor.insertSyncBlock'),
        hint: '/tbk',
        disabled: true,
      },
      {
        id: 'general-code',
        group: 'general',
        icon: 'code',
        label: t('commonDocEditor.insertCodeBlock'),
        hint: '/dmk',
        run: () => exec((editor) => editor.chain().focus().toggleCodeBlock().run()),
      },
      {
        id: 'online-doc',
        group: 'general',
        icon: 'file',
        label: t('commonDocEditor.insertOnlineDoc'),
        hint: '/zxwd',
        disabled: true,
      },
      {
        id: 'template',
        group: 'general',
        icon: 'file',
        label: t('commonDocEditor.insertTemplateContent'),
        hint: '/mbnr',
        disabled: true,
      },
      {
        id: 'emoji',
        group: 'general',
        icon: 'emoji',
        label: t('commonDocEditor.insertEmoji'),
        hint: '/bq',
        disabled: true,
      },
      {
        id: 'tag',
        group: 'general',
        icon: 'tag',
        label: t('commonDocEditor.insertTag'),
        hint: '/bq',
        disabled: true,
      },
      {
        id: 'formula',
        group: 'general',
        icon: 'formula',
        label: t('commonDocEditor.insertFormula'),
        hint: '/gs',
        disabled: true,
      },

      // 样式布局
      {
        id: 'highlight-block',
        group: 'layout',
        icon: 'highlight',
        label: t('commonDocEditor.insertHighlightBlock'),
        hint: '/glk',
        disabled: true,
      },
      {
        id: 'columns',
        group: 'layout',
        icon: 'columns',
        label: t('commonDocEditor.insertColumns'),
        hint: '>',
        disabled: true,
      },
      {
        id: 'layout-divider',
        group: 'layout',
        icon: 'divider',
        label: t('commonDocEditor.insertDivider'),
        hint: '/fgx',
        run: () => exec((editor) => editor.chain().focus().setHorizontalRule().run()),
      },
      {
        id: 'asset-library',
        group: 'layout',
        icon: 'image',
        label: t('commonDocEditor.insertAssetLibrary'),
        hint: '/sck',
        disabled: true,
      },

      // 数据
      {
        id: 'spreadsheet',
        group: 'data',
        icon: 'table',
        label: t('commonDocEditor.insertSpreadsheet'),
        hint: '/dzbg',
        disabled: true,
      },

      // 画板图形
      {
        id: 'whiteboard',
        group: 'canvas',
        icon: 'whiteboard',
        label: t('commonDocEditor.insertWhiteboard'),
        hint: '/bb',
        disabled: true,
      },
    ]
  }, [t, exec, opts.handlers])

  const openInsertPanel = useCallback((el?: HTMLElement | null) => {
    const { editor, readonly } = optsRef.current
    if (readonly || !editor) return
    if (el) setInsertReference(el)
    setInsertOpen(true)
  }, [])

  const applyInsertItem = useCallback((item: BsDocumentInsertItem) => {
    if (item.disabled || !item.run) return
    item.run()
    setInsertOpen(false)
  }, [])

  /** 网格选中行列数后交给宿主的表格能力 */
  const applyTableSize = useCallback((rows: number, cols: number) => {
    setInsertOpen(false)
    const { handlers, readonly } = optsRef.current
    if (readonly) return
    handlers?.table?.(rows, cols)
  }, [])

  return {
    insertOpen,
    insertReference,
    insertItems: items,
    setInsertOpen,
    openInsertPanel,
    applyInsertItem,
    applyTableSize,
  }
}
