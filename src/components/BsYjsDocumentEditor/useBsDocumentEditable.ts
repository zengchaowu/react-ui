import { useEffect, useState } from 'react'
import { onBsDocumentEditableChange } from '@zengchaowu/ui-shared-rich-text/BsYjsDocumentEditor/editable'

/** 内核侧的 Editor 类型：各适配器包会对它做模块增强，这里只取公共签名 */
type BsDocumentEditor = Parameters<typeof onBsDocumentEditableChange>[0]

/**
 * 节点视图里读「现在能不能编辑」。
 *
 * `editor.isEditable` 不是响应式的（查看者打开链接、或切到查看模式时不会触发重渲染），
 * 这里订阅内核的可编辑状态变化，节点视图据此重新渲染。
 */
export function useBsDocumentEditable(editor: BsDocumentEditor) {
  const [editable, setEditable] = useState(editor.isEditable)
  useEffect(() => {
    setEditable(editor.isEditable)
    return onBsDocumentEditableChange(editor, setEditable)
  }, [editor])
  return editable
}
