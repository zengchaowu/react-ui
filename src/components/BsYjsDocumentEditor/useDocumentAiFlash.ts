import { useEffect, useRef, useState } from 'react'
import type { Editor } from '@zengchaowu/ui-shared-rich-text/core'
import { createBsDocumentAiFlash } from '@zengchaowu/ui-shared-rich-text/BsYjsDocumentEditor/aiFlash'
import type { BsDocumentAiFlash } from '@zengchaowu/ui-shared/components/BsYjsDocumentEditor/types'

/**
 * AI 改动闪烁的 React 适配：闪烁逻辑（插件、装饰、重试、定时器）在内核
 * `createBsDocumentAiFlash`，这里只转发三个生命周期事件。
 */
export function useDocumentAiFlash(
  editor: Editor | null,
  change: BsDocumentAiFlash | undefined,
  enabled: boolean,
) {
  const editorRef = useRef(editor)
  editorRef.current = editor
  const [flash] = useState(() =>
    createBsDocumentAiFlash({ getEditor: () => editorRef.current }),
  )

  useEffect(() => {
    if (editor && !editor.isDestroyed) flash.ensurePlugin(editor)
  }, [editor, flash])

  useEffect(() => {
    if (!enabled) return
    flash.flashIfNew(change)
  }, [editor, change, enabled, flash])

  useEffect(() => () => flash.dispose(), [flash])
}
