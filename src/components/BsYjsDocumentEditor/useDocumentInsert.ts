import { useCallback, useMemo, useRef, useState } from 'react'
import type { Editor } from '@zengchaowu/ui-shared-rich-text/core'
import type { VirtualElement } from '@zengchaowu/ui-shared/components/CwPopup/types/state'
import type { BsDocumentInsertHandlers } from '@zengchaowu/ui-shared/components/BsYjsDocumentEditor/types'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'
import { buildBsDocumentInsertItems } from '@zengchaowu/ui-shared-rich-text/BsYjsDocumentEditor/insertItems'
import type { BsDocumentInsertItem } from './types'

/**
 * 工具栏「插入」面板：与「/」文本菜单分离，按钉钉文档的分类列出插入项。
 *
 * 条目清单由内核 `buildBsDocumentInsertItems` 生成（与 Vue 版同一份），
 * 这里只做 memo 包装与弹层状态。图片 / 表格依赖宿主的站点能力
 * （上传链路、自定义节点），由 `state.insert` 注入；未注入的条目统一置灰。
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

  const items = useMemo<BsDocumentInsertItem[]>(
    () =>
      buildBsDocumentInsertItems({
        t,
        handlers: opts.handlers,
        exec,
        onLink: () => {
          if (optsRef.current.readonly) return
          optsRef.current.onLink()
        },
      }),
    [t, exec, opts.handlers],
  )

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
