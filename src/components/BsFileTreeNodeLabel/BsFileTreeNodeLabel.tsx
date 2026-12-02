import { Fragment } from 'react'
import CwEditableText from '../CwEditableText/CwEditableText'
import type { BsFileTreeNodeLabelProps } from './types'
import { pathBasename } from '@zengchaowu/shared/functions/path/pathBasename'

/** 文件树节点标签：重命名输入态 / 紧凑路径段 / 普通标签 */
export default function BsFileTreeNodeLabel({
  node,
  labelClass,
  hoverTitle,
  renamingPath,
  commitRename,
  cancelRename,
  rootKey = '',
}: BsFileTreeNodeLabelProps) {
  /** 节点相对路径；根节点返回 null */
  const key = String(node.key ?? '').trim()
  const nodeRel = !key || (rootKey && key === rootKey) ? null : key

  const isRenaming = Boolean(renamingPath) && renamingPath === nodeRel

  const renameBasename = nodeRel
    ? pathBasename(nodeRel)
    : String(node.label ?? '')

  const rawCompactSegments = node.compactSegments
  const compactSegments =
    Array.isArray(rawCompactSegments) && rawCompactSegments.length >= 2
      ? rawCompactSegments.map((s) => String(s))
      : null

  if (isRenaming) {
    return (
      <div
        className="min-w-0 flex-1"
        onPointerDown={(event) => event.stopPropagation()}
        onClick={(event) => event.stopPropagation()}
        onDoubleClick={(event) => event.stopPropagation()}
      >
        <CwEditableText
          value={renameBasename}
          defaultEditing={true}
          spellcheck={false}
          appearance="plain"
          editIconVisibility="never"
          asyncModify={commitRename}
          onCancel={() => cancelRename?.()}
        />
      </div>
    )
  }

  if (compactSegments) {
    return (
      <span
        className="inline-flex min-w-0 max-w-full items-center truncate"
        title={hoverTitle || node.label}
      >
        {compactSegments.map((seg, i) => (
          <Fragment key={`${node.key}:${i}`}>
            {i > 0 ? (
              <span
                className="shrink-0 px-0.5 text-[var(--text-color-placeholder)]"
                aria-hidden="true"
              >
                {'\\'}
              </span>
            ) : null}
            <span
              className={
                i === compactSegments.length - 1
                  ? labelClass
                  : 'text-[var(--text-color-secondary)]'
              }
            >
              {seg}
            </span>
          </Fragment>
        ))}
      </span>
    )
  }

  return (
    <span className={['min-w-0 truncate', labelClass].filter(Boolean).join(' ')} title={hoverTitle || node.label}>
      {node.label}
    </span>
  )
}