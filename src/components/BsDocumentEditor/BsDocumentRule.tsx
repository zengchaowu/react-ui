import type { DocNode } from '@zengchaowu/shared/functions/editor/doc/docTypes'
import { docPathKey } from '@zengchaowu/ui-shared/components/BsDocumentEditor/dom/docDomMapping'

export interface BsDocumentRuleProps {
  node: DocNode
  path: number[]
  selected?: boolean
}

/**
 * 分割线：整块 atom，行内由横线与尾部光标槽组成。
 *
 * 光标槽里放一个零宽字符：模型偏移 1（块尾 / 右侧）映射到它末尾，
 * 原生光标就会像文本行尾一样显示在分割线右侧。
 * 作为「节点视图」注册在 `nodeViews.tsx`，文档树渲染逻辑不再为它单独分支。
 */
export function BsDocumentRule({ path, selected = false }: BsDocumentRuleProps) {
  return (
    // 整行分割线不接收指针：不落原生光标，也不启动正文指针手势（否则会被挪到下方文本块）；
    // 右侧交互区在正文外侧单独处理。
    <div
      data-doc-path={docPathKey(path)}
      data-doc-rule
      className="bs-doc-rule"
      onPointerDown={(event) => {
        event.preventDefault()
        event.stopPropagation()
      }}
    >
      <hr
        className={[
          'bs-doc-rule-line',
          selected ? '!border-[var(--brand-color-6)]' : '',
        ].join(' ')}
      />
      <span data-doc-block-caret className="bs-doc-rule-caret" aria-hidden="true">
        {'\u200B'}
      </span>
    </div>
  )
}

export default BsDocumentRule
