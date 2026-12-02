import { CwFileIcon } from '../CwFileIcon'
import { CW_FILE_ICON_SIZE_TREE_ROW } from '@zengchaowu/ui-shared/functions/ui/cwRemSize'
import type { CwTreeNode } from '../CwTree'
import type { GitStatusTreeNode } from '@zengchaowu/shared/functions/git/buildGitStatusTreeNodes'
import type { BsCodeWorkspaceGitPanelTreeLabelProps } from './types'

function asGitNode(node: CwTreeNode): GitStatusTreeNode {
  return node as GitStatusTreeNode
}

/** Git 状态树节点标签：section / repo / changes / file 四种排版 */
export default function BsCodeWorkspaceGitPanelTreeLabel({
  node,
  fileLabelClass,
}: BsCodeWorkspaceGitPanelTreeLabelProps) {
  if (asGitNode(node).nodeKind === 'section') {
    return (
      <span className="git-scm-section-label uppercase tracking-wide text-[var(--text-color-primary)] [font-size:11px] [font-weight:600]">
        {node.label}
      </span>
    )
  }

  if (asGitNode(node).nodeKind === 'repo') {
    return (
      <span className="font-semibold text-[var(--text-color-primary)] [font-size:var(--font-size-body)]">
        {node.label}
      </span>
    )
  }

  if (asGitNode(node).nodeKind === 'changes') {
    return (
      <span className="text-[var(--text-color-explorer)] [font-size:11px]">
        {node.label}
      </span>
    )
  }

  if (asGitNode(node).nodeKind === 'file') {
    return (
      <span className="inline-flex min-w-0 max-w-full items-center gap-1.5">
        <CwFileIcon
          className="shrink-0"
          path={String(asGitNode(node).gitPath || node.key)}
          isDirectory={false}
          size={CW_FILE_ICON_SIZE_TREE_ROW}
        />
        <span className="inline-flex min-w-0 max-w-full items-baseline gap-1.5">
          <span
            className={[
              'min-w-0 truncate [font-size:var(--font-size-caption)] leading-snug',
              fileLabelClass(asGitNode(node)),
            ]
              .filter(Boolean)
              .join(' ')}
          >
            {node.label}
          </span>
          {asGitNode(node).gitRelDir ? (
            <span
              className="min-w-0 truncate [font-size:11px] text-[var(--text-color-placeholder)]"
              title={asGitNode(node).gitRelDir}
            >
              {asGitNode(node).gitRelDir}
            </span>
          ) : null}
        </span>
      </span>
    )
  }

  return <span className="text-[var(--text-color-secondary)]">{node.label}</span>
}