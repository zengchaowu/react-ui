import type { CwFlowNodeRendererProps, CwFlowRectangleNodeData } from '@zengchaowu/ui-shared/components/CwFlow/types'
import { useCommonDictText } from '../../../i18n/domains/commonDict'

/** 矩形节点 */
export function CwFlowRectangleNode({ node, selected, disabled }: CwFlowNodeRendererProps) {
  const data = node.data as unknown as CwFlowRectangleNodeData
  const t = useCommonDictText()
  return (
    <div
      className={[
        'min-w-[9.375rem] max-w-[15.625rem] rounded border-2 border-[var(--border-color)] bg-[var(--bg-color-container)] transition-all duration-200',
        selected ? 'border-[var(--brand-color-6)] ring-2 ring-[var(--brand-color-focus)]' : '',
        disabled ? 'opacity-60' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="hairline-border-b border-[var(--border-color)] bg-[var(--bg-color-secondarycontainer)] px-3 py-2 text-sm font-bold text-[var(--text-color-primary)]">
        {data.label}
      </div>
      <div className="px-3 py-2 text-xs text-[var(--text-color-secondary)]">
        {data.description || t('commonDict.flow.noDescription')}
      </div>
    </div>
  )
}

export default CwFlowRectangleNode
