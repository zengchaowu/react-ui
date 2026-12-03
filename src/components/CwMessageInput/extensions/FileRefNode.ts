import { Node, mergeAttributes } from '@zengchaowu/ui-shared-rich-text/core'
import {
  IM_RICH_FILE_ATTR,
  IM_RICH_FILE_PATH_ATTR,
  IM_RICH_FILE_LINES_ATTR,
  IM_RICH_LABEL_ATTR,
} from '@zengchaowu/shared/functions/im/imRichContentHtml'
import { ReactNodeViewRenderer } from '@zengchaowu/ui-shared-rich-text-react'
import { INLINE_CHIP_REACT_RENDERER_CLASS } from '../chips/chipStyles'
import { FileRefNodeView } from './FileRefNodeView'
import { translateCwText } from '../../../i18n'
// 副作用：注册 sharedChat 域文案（序列化 / 节点配置不在组件内，只能走 translateCwText）
import '../../../i18n/domains/sharedChat'

export interface FileRefNodeOptions {
  /** 点击关闭按钮时触发 */
  onRemove?: (payload: { id: string; attachKey?: string }) => void
  removeAriaLabel?: string
}

function attrsFromFileRefEl(el: HTMLElement) {
  const id = el.getAttribute('data-file-ref') || ''
  const path = el.getAttribute('data-file-path') || ''
  const lines = el.getAttribute('data-file-lines') || undefined
  const attachKey = el.getAttribute('data-attach-key') || undefined
  const labelEl = el.querySelector('.cw-file-ref-label')
  const label =
    (labelEl?.textContent?.trim() || path.split('/').pop() || path || '') as string
  return {
    id,
    path,
    label,
    lines: lines || undefined,
    attachKey: attachKey || undefined,
    isDirectory: el.hasAttribute('data-file-dir'),
    refKind: el.getAttribute('data-cw-ref-kind') || '',
    refId: el.getAttribute('data-cw-ref-id') || '',
    icon: el.getAttribute('data-cw-ref-icon') || '',
  }
}

/**
 * 文件引用：`CwMessageInputInlineChip` + `CwTooltip`（等价 Vue `FileRefNode`）。
 */
export const FileRefNode = Node.create<FileRefNodeOptions>({
  name: 'fileRef',

  group: 'inline',

  inline: true,

  selectable: true,

  draggable: false,

  atom: true,

  addOptions() {
    return {
      onRemove: undefined,
      removeAriaLabel: undefined,
    }
  },

  addAttributes() {
    return {
      id: { default: '' },
      path: { default: '' },
      label: { default: '' },
      lines: { default: undefined as string | undefined },
      attachKey: { default: undefined as string | undefined },
      /** 文件夹引用：前导图标用文件夹图，且编辑器 DOM 上带 `data-file-dir` 供复制粘贴还原 */
      isDirectory: { default: false },
      /** 结构化引用类型（如 work 的 `project` / `folder` / `file`）；空串表示普通文件引用 */
      refKind: { default: '' },
      /** 结构化引用的业务 id；空串表示普通文件引用 */
      refId: { default: '' },
      /** 前导字体图标 class（如项目图标）；空串按文件 / 文件夹图标 */
      icon: { default: '' },
    }
  },

  parseHTML() {
    return [
      {
        tag: `span[${IM_RICH_FILE_ATTR}]`,
        getAttrs: (el) => {
          const path = (el as HTMLElement).getAttribute(IM_RICH_FILE_PATH_ATTR) || ''
          const label =
            (el as HTMLElement).getAttribute(IM_RICH_LABEL_ATTR)?.trim() ||
            (el as HTMLElement).textContent?.trim() ||
            path
          return {
            id: `ref_${Date.now()}`,
            path,
            label,
            lines:
              (el as HTMLElement).getAttribute(IM_RICH_FILE_LINES_ATTR)?.trim() ||
              undefined,
            isDirectory: (el as HTMLElement).hasAttribute('data-file-dir'),
            refKind: (el as HTMLElement).getAttribute('data-cw-ref-kind') || '',
            refId: (el as HTMLElement).getAttribute('data-cw-ref-id') || '',
            icon: (el as HTMLElement).getAttribute('data-cw-ref-icon') || '',
          }
        },
      },
      {
        tag: 'span[data-file-ref]',
        getAttrs: (el) => attrsFromFileRefEl(el as HTMLElement),
      },
      {
        tag: 'span[data-cw-file-ref-wrap]',
        getAttrs: (el) => {
          const inner = (el as HTMLElement).querySelector('[data-file-ref]')
          if (!inner) return false
          return attrsFromFileRefEl(inner as HTMLElement)
        },
      },
    ]
  },

  renderHTML({ node }) {
    const path = String(node.attrs.path ?? '').trim()
    const label =
      String(node.attrs.label ?? '').trim() ||
      path.split(/[/\\]/).pop() ||
      path ||
      'file'
    const lines = String(node.attrs.lines ?? '').trim()
    const refKind = String(node.attrs.refKind ?? '').trim()
    const refId = String(node.attrs.refId ?? '').trim()
    const icon = String(node.attrs.icon ?? '').trim()
    return [
      'span',
      mergeAttributes({
        [IM_RICH_FILE_ATTR]: '',
        [IM_RICH_FILE_PATH_ATTR]: path,
        [IM_RICH_LABEL_ATTR]: label,
        ...(lines ? { [IM_RICH_FILE_LINES_ATTR]: lines } : {}),
        ...(node.attrs.isDirectory ? { 'data-file-dir': '' } : {}),
        ...(refKind ? { 'data-cw-ref-kind': refKind } : {}),
        ...(refId ? { 'data-cw-ref-id': refId } : {}),
        ...(icon ? { 'data-cw-ref-icon': icon } : {}),
      }),
      label,
    ]
  },

  renderText({ node }) {
    const label =
      String(node.attrs.label ?? '').trim() || String(node.attrs.path ?? '').trim()
    return label
      ? translateCwText('sharedChat.messageInput.filePlainText', { label })
      : translateCwText('sharedChat.messageInput.filePlainTextEmpty')
  },

  addNodeView() {
    return ReactNodeViewRenderer(FileRefNodeView, {
      className: INLINE_CHIP_REACT_RENDERER_CLASS,
    })
  },
})
