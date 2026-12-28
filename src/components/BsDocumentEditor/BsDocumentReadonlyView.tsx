/**
 * 文档只读渲染：复用编辑器同一套 BsDocumentNode / nodeViews。
 *
 * 表格单元格展示态与进入编辑态必须长得完全一致；过去展示态用 shared 的 docToHtml
 * 输出简化 HTML（语义标签、无任务勾选框、简化图片结构），进入编辑换成编辑器真实 DOM 后
 * 样式就会整体跳变。这里用只读上下文直接把文档树交给同一套渲染组件。
 */
import { useMemo, useRef } from 'react'
import type { DocDocument } from '@zengchaowu/shared/functions/editor/doc/docTypes'
import { createDocEditorState } from '@zengchaowu/shared/functions/editor/doc/docEditorState'
import type { DocEditorController } from '@zengchaowu/shared/functions/editor/doc/createDocEditorController'
import type { BsDocumentCodeHighlighter } from '@zengchaowu/ui-shared/components/BsDocumentEditor/types'
import type { BsDocumentFormulaRenderer } from '@zengchaowu/ui-shared/components/BsDocumentEditor/types'
import { docPathKey } from '@zengchaowu/ui-shared/components/BsDocumentEditor/dom/docDomMapping'
import { BsDocumentNode } from './BsDocumentNode'
import { BsDocumentEditorContext, type BsDocumentEditorContextValue } from './context'

export interface BsDocumentReadonlyViewProps {
  doc: DocDocument
  highlightCode?: BsDocumentCodeHighlighter
  /** 公式渲染：宿主注入后展示态与编辑态一致 */
  renderFormula?: BsDocumentFormulaRenderer
}

export function BsDocumentReadonlyView({ doc, highlightCode, renderFormula }: BsDocumentReadonlyViewProps) {
  const state = useMemo(() => createDocEditorState(doc), [doc])
  const composingKey = useRef<string | null>(null)

  const contextValue = useMemo<BsDocumentEditorContextValue>(() => {
    // 只读渲染没有任何编辑动作；nodeViews 在只读态不会走到编辑分支
    const controller = {
      execute: () => {},
      getState: () => state,
    } as unknown as DocEditorController
    return {
      controller,
      state,
      readonly: true,
      selecting: false,
      placeholder: '',
      composingKey,
      blockRenderKey: (path) => docPathKey(path),
      // 只读视图不在虚拟滚动容器里：直接按 DOM 定位滚动，目录块点击仍然可用
      scrollToBlock: (path) => {
        if (typeof document === 'undefined') return
        document
          .querySelector<HTMLElement>(`[data-doc-path="${docPathKey(path)}"]`)
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      },
      highlightCode,
      renderFormula,
    }
  }, [highlightCode, renderFormula, state])

  return (
    <BsDocumentEditorContext.Provider value={contextValue}>
      {doc.content.map((node, index) => (
        <BsDocumentNode key={docPathKey([index])} node={node} path={[index]} />
      ))}
    </BsDocumentEditorContext.Provider>
  )
}
