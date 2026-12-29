/**
 * 目录块：按文档当前标题实时生成条目，点击把对应标题滚到视口顶部。
 *
 * 条目只存在于渲染层（模型里只有 `toc` 节点本身），增删标题时目录自动跟随，
 * 协同对端也不需要同步第二份标题清单；跳转复用虚拟滚动的定位能力，
 * 因此目标标题不在窗口化渲染范围里也能定位到。
 */
import type { DocNode } from '@zengchaowu/shared/functions/editor/doc/docTypes'
import { extractDocOutline } from '@zengchaowu/shared/functions/editor/doc/docOutline'
import { docPathKey } from '@zengchaowu/ui-shared/components/BsDocumentEditor/dom/docDomMapping'
import { useBsDocumentEditorContext } from './context'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'

export interface BsDocumentTocBlockProps {
  node: DocNode
  path: number[]
  selected?: boolean
}

/** 标题级别决定层级缩进：h1 顶格，h2 往后每级缩一格 */
function itemIndent(level: number): Record<string, string> {
  const depth = Math.max(level - 1, 0)
  return depth ? { paddingLeft: `${depth}em` } : {}
}

export function BsDocumentTocBlock({ path, selected }: BsDocumentTocBlockProps) {
  const t = useCommonDocEditorText()
  const ctx = useBsDocumentEditorContext()

  const items = extractDocOutline(ctx.state.doc)
  const pathKey = docPathKey(path)

  return (
    /*
      目录块不接收指针手势：点条目由这里自己处理跳转，
      若把 pointerdown 交给正文，编辑器会把落点换算成「块内的文字位置」。
    */
    <div
      data-doc-path={pathKey}
      data-doc-toc
      className={`bs-doc-toc relative my-[0.65em] rounded border px-3 py-2 ${
        selected ? 'border-[var(--brand-color-6)]' : 'border-[var(--border-color)]'
      }`}
      onPointerDown={(event) => {
        event.preventDefault()
        event.stopPropagation()
      }}
    >
      {items.length ? (
        <ol className="m-0 list-none p-0">
          {items.map((item) => (
            <li key={item.id} style={itemIndent(item.level)}>
              <button
                type="button"
                className="w-full rounded px-1 py-0.5 text-left text-[length:var(--font-size-body)] text-[var(--text-color-primary)] transition-colors duration-150 hover:bg-[var(--bg-color-component-hover)] hover:text-[var(--brand-color-6)]"
                onClick={() => ctx.scrollToBlock(item.path)}
              >
                {item.text}
              </button>
            </li>
          ))}
        </ol>
      ) : (
        <p className="m-0 text-[length:var(--font-size-body)] text-[var(--text-color-placeholder)]">
          {t('commonDocEditor.tocEmpty')}
        </p>
      )}
      {/* 块级 atom 的光标槽：模型偏移 1（块尾）映射到这里 */}
      <span data-doc-block-caret className="bs-doc-block-caret" aria-hidden="true">
        {'\u200B'}
      </span>
    </div>
  )
}

export default BsDocumentTocBlock
