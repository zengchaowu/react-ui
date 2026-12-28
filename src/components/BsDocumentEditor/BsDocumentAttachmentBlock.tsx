/**
 * 附件块：独占一行的文件卡片。
 *
 * 模型里只有文件名 / 大小 / 类型 / 地址，卡片只做展示与打开：
 * 上传由宿主完成（`uploadAttachment`），组件库不碰对象存储，也不缓存二进制。
 * 作为「节点视图」注册在 `nodeViews.tsx`，与分割线 / 目录 / 公式块同一套渲染入口。
 */
import type { DocNode } from '@zengchaowu/shared/functions/editor/doc/docTypes'
import {
  docAttachmentAttrs,
  docAttachmentExtension,
  formatDocAttachmentSize,
} from '@zengchaowu/shared/functions/editor/doc/docAttachment'
import { docPathKey } from '@zengchaowu/ui-shared/components/BsDocumentEditor/dom/docDomMapping'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'

export interface BsDocumentAttachmentBlockProps {
  node: DocNode
  path: number[]
  selected?: boolean
}

export function BsDocumentAttachmentBlock({ node, path, selected }: BsDocumentAttachmentBlockProps) {
  const t = useCommonDocEditorText()
  const attrs = docAttachmentAttrs(node)
  const pathKey = docPathKey(path)
  const sizeText = formatDocAttachmentSize(attrs.size)
  /** 角标：优先扩展名，其次 MIME 末段（`application/pdf` → PDF），都取不到时用通用文件字样 */
  const badge =
    docAttachmentExtension(attrs.name)
    || (attrs.mime.split('/').pop() ?? '').toUpperCase()
    || t('commonDocEditor.attachmentBadge')
  /** 展示名：文件名缺失（外部粘贴）时退回地址 */
  const fileName = attrs.name || attrs.url

  /**
   * 打开附件：块级 atom 已吞掉 pointerdown（避免光标闪到别处），
   * 链接跳转在这里显式触发，不依赖浏览器对嵌套链接的默认行为。
   */
  function openFile(event: { preventDefault: () => void }) {
    event.preventDefault()
    if (!attrs.url) return
    window.open(attrs.url, '_blank', 'noopener,noreferrer')
  }

  return (
    <div
      data-doc-path={pathKey}
      data-doc-attachment-block
      className="bs-doc-attachment relative my-[0.65em]"
      contentEditable={false}
      onPointerDown={(event) => {
        event.preventDefault()
        event.stopPropagation()
      }}
    >
      {/* 用 `<a>` 承载卡片：右键「复制链接」与中键新窗口打开都还能用 */}
      <a
        href={attrs.url || undefined}
        download={attrs.name || undefined}
        target="_blank"
        rel="noopener noreferrer"
        className={`flex max-w-[420px] items-center gap-2 rounded-lg border bg-[var(--bg-color-component)] px-3 py-2 no-underline transition-colors duration-150 hover:border-[var(--brand-color-6)] ${
          selected ? 'border-[var(--brand-color-6)]' : 'border-[var(--border-color)]'
        } ${attrs.url ? 'cursor-pointer' : 'cursor-default'}`}
        onClick={(event) => {
          event.stopPropagation()
          openFile(event)
        }}
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-[var(--bg-color-component-hover)] text-[length:var(--font-size-caption)] font-semibold text-[var(--brand-color-6)]">
          {badge}
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-[length:var(--font-size-body)] text-[var(--text-color-primary)]">
            {fileName}
          </span>
          {sizeText ? (
            <span className="text-[length:var(--font-size-caption)] text-[var(--text-color-secondary)]">
              {sizeText}
            </span>
          ) : null}
        </span>
      </a>
      {/* 块级 atom 的光标槽：模型偏移 1（块尾）映射到这里 */}
      <span data-doc-block-caret className="bs-doc-block-caret" aria-hidden="true">
        {'\u200B'}
      </span>
    </div>
  )
}

export default BsDocumentAttachmentBlock
