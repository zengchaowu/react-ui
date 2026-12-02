/**
 * Git SCM 树右键菜单：打开 / 在资源管理器显示 / 丢弃更改
 * （React 版，对应 vue-ui `useCodeWorkspaceGitContextMenu`）。
 */
import { useCallback, useRef } from 'react'
import type { MouseEvent as ReactMouseEvent } from 'react'
import { pathBasename } from '@zengchaowu/shared/functions/path/pathBasename'
import type { GitStatusTreeNode } from '@zengchaowu/shared/functions/git/buildGitStatusTreeNodes'
import type { GitDiscardKind } from '@zengchaowu/shared/functions/git/gitTypes'
import type { CodeWorkspaceElectronDeps } from '@zengchaowu/shared/types/codeWorkspace/electronApi'
import type { CwTreeNode } from '../components/CwTree'
import { showConfirmDialog } from '../components/CwConfirmDialog'
import { showCwContextMenu } from '../components/CwContextMenu/showCwContextMenu'
import type { CwContextMenuItem } from '../components/CwContextMenu/types'
import { showMessage } from '../utils/appMessage'
import { translateCwText } from '../i18n'
// 引入域文件以注册 codeWorkspace 文案，translateCwText 才能取到
import '../i18n/domains/codeWorkspace'

export type GitScmContextAction = 'open' | 'reveal' | 'discard'

/** 可接受的右键事件：React 合成事件或原生 MouseEvent（定位只用坐标与锚点） */
type CwPointerEvent = ReactMouseEvent<Element> | MouseEvent

function asGitNode(node: CwTreeNode): GitStatusTreeNode {
  return node as unknown as GitStatusTreeNode
}

function resolveDiscardKind(node: GitStatusTreeNode): GitDiscardKind {
  if (node.gitStatus === 'untracked') return 'untracked'
  if (node.gitStaged) return 'staged'
  return 'unstaged'
}

function joinRootAbs(rootAbs: string, relPosix: string): string {
  const root = rootAbs.replace(/[/\\]+$/, '')
  const sep = root.includes('\\') ? '\\' : '/'
  const rel = relPosix.replace(/\//g, sep)
  return `${root}${sep}${rel}`
}

function buildItems(node: GitStatusTreeNode): CwContextMenuItem[] {
  const kind = resolveDiscardKind(node)
  const discardLabel =
    kind === 'untracked'
      ? translateCwText('codeWorkspace.gitMessages.deleteFile')
      : kind === 'staged'
        ? translateCwText('codeWorkspace.gitMessages.discardStaged')
        : translateCwText('codeWorkspace.gitMessages.discardChanges')
  return [
    { key: 'open', label: translateCwText('codeWorkspace.gitMessages.openFile') },
    {
      key: 'reveal',
      label: translateCwText('codeWorkspace.gitMessages.revealInExplorer'),
      dividerAfter: true,
    },
    { key: 'discard', label: discardLabel, danger: true },
  ]
}

export interface UseCodeWorkspaceGitContextMenuOptions {
  getRootAbs: () => string | null
  openFile: (path: string) => void
  discardChanges: (
    path: string,
    kind: GitDiscardKind,
  ) => Promise<{ ok: true } | { ok: false; error: string }>
  onAfterDiscard?: (info: { path: string; kind: GitDiscardKind }) => void
}

/**
 * Git SCM 树右键菜单。
 *
 * @param options - 根路径、打开文件与丢弃回调
 * @param deps - 宿主注入的 Electron 桥
 */
export function useCodeWorkspaceGitContextMenu(
  options: UseCodeWorkspaceGitContextMenuOptions,
  deps: CodeWorkspaceElectronDeps,
) {
  const optionsRef = useRef(options)
  optionsRef.current = options

  const revealInExplorer = useCallback(
    async (relPath: string) => {
      const root = String(optionsRef.current.getRootAbs() ?? '').trim()
      if (!root) {
        showMessage(translateCwText('codeWorkspace.gitMessages.noWorkspace'), 'warning')
        return
      }
      const api = deps.getElectronApi()
      if (!api?.showPathInFolder) {
        showMessage(
          translateCwText('codeWorkspace.gitMessages.revealUnsupported'),
          'error',
        )
        return
      }
      const showPathInFolder = api.showPathInFolder
      const abs = joinRootAbs(root, relPath)
      const res = await showPathInFolder(abs)
      if (res && 'ok' in res && res.ok === false) {
        showMessage(
          res.error || translateCwText('codeWorkspace.gitMessages.revealFailed'),
          'error',
        )
      }
    },
    [deps],
  )

  const confirmAndDiscard = useCallback(
    async (node: GitStatusTreeNode, path: string) => {
      const kind = resolveDiscardKind(node)
      const name = pathBasename(path) || path
      const message =
        kind === 'untracked'
          ? translateCwText('codeWorkspace.gitMessages.confirmDeleteUntracked', { name })
          : translateCwText('codeWorkspace.gitMessages.confirmDiscardChanges', { name })
      const result = await showConfirmDialog({
        title:
          kind === 'untracked'
            ? translateCwText('codeWorkspace.gitMessages.deleteFile')
            : translateCwText('codeWorkspace.gitMessages.discardChanges'),
        message,
        confirmText:
          kind === 'untracked'
            ? translateCwText('codeWorkspace.gitMessages.delete')
            : translateCwText('codeWorkspace.gitMessages.discard'),
        cancelText: translateCwText('codeWorkspace.gitMessages.cancel'),
        confirmType: 'danger',
      })
      if (result !== 'confirm') return
      const res = await optionsRef.current.discardChanges(path, kind)
      if (!res.ok) {
        showMessage(res.error, 'error')
        return
      }
      optionsRef.current.onAfterDiscard?.({ path, kind })
    },
    [],
  )

  const handleAction = useCallback(
    async (action: GitScmContextAction, node: GitStatusTreeNode, path: string) => {
      if (action === 'open') {
        optionsRef.current.openFile(path)
        return
      }
      if (action === 'reveal') {
        await revealInExplorer(path)
        return
      }
      if (action === 'discard') {
        await confirmAndDiscard(node, path)
      }
    },
    [confirmAndDiscard, revealInExplorer],
  )

  const openGitScmContextMenu = useCallback(
    (node: CwTreeNode, event: CwPointerEvent) => {
      event.preventDefault()
      event.stopPropagation()
      const n = asGitNode(node)
      if (n.nodeKind !== 'file') return
      const path = String(n.gitPath || n.key || '').trim()
      if (!path) return

      showCwContextMenu({
        x: event.clientX,
        y: event.clientY,
        items: buildItems(n),
        event: event as unknown as Event,
        appearance: 'plain',
        onSelect: (key) => {
          void handleAction(key as GitScmContextAction, n, path)
        },
      })
    },
    [handleAction],
  )

  return { openGitScmContextMenu }
}