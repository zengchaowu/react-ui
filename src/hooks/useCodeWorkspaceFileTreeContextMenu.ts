/**
 * 资源管理器右键菜单：显示 / 复制 / 剪切 / 粘贴 / 重命名 / 删除。
 *
 * Vue `useCodeWorkspaceFileTreeContextMenu` 的 React 移植：`renamingPath` ref 改为 state（写入口
 * `setRenamingPath`），入参改用普通值 + ref 镜像；粘贴剪贴板仍是模块级共享状态（与 Vue 一致）。
 */
import { useCallback, useRef, useState } from 'react'
import type { CwTreeNode } from '../components/CwTree'
import { showConfirmDialog } from '../components/CwConfirmDialog'
import {
  showCwContextMenu,
  type CwContextMenuItem,
} from '../components/CwContextMenu'
import { showMessage } from '../utils/appMessage'
import { pathBasename } from '@zengchaowu/shared/functions/path/pathBasename'
import type { CodeWorkspaceElectronDeps } from '@zengchaowu/shared/types/codeWorkspace/electronApi'
import { useCodeWorkspaceText } from '../i18n/domains/codeWorkspace'

export type FileTreeContextMenuAction =
  | 'reveal'
  | 'copy'
  | 'cut'
  | 'paste'
  | 'rename'
  | 'delete'

type FsClipboard = {
  rootAbs: string
  mode: 'copy' | 'cut'
  paths: string[]
}

let fsClipboard: FsClipboard | null = null

function posixDirname(rel: string): string {
  const p = rel.replace(/\\/g, '/').replace(/\/+$/, '')
  const idx = p.lastIndexOf('/')
  return idx <= 0 ? '' : p.slice(0, idx)
}

function isDirectoryNode(node: CwTreeNode): boolean {
  return node.isLeaf === false || Boolean(node.children?.length)
}

function nodeRelPath(node: CwTreeNode, rootKey: string): string | null {
  const key = String(node.key ?? '').trim()
  if (!key || key === rootKey) return null
  return key
}

function pasteTargetDirRel(node: CwTreeNode, rootKey: string): string {
  const rel = nodeRelPath(node, rootKey)
  if (!rel) return ''
  if (isDirectoryNode(node)) return rel
  return posixDirname(rel)
}

function canPasteTo(rootAbs: string | null, targetDirRel: string): boolean {
  if (!rootAbs || !fsClipboard || fsClipboard.rootAbs !== rootAbs) return false
  if (fsClipboard.paths.length === 0) return false
  const target = targetDirRel.replace(/\\/g, '/')
  return !fsClipboard.paths.some((from) => {
    const src = from.replace(/\\/g, '/')
    if (target === src) return true
    if (target.startsWith(`${src}/`)) return true
    return false
  })
}

function joinRootAbs(rootAbs: string, relPosix: string): string {
  const root = rootAbs.replace(/[/\\]+$/, '')
  if (!relPosix) return root
  const sep = root.includes('\\') ? '\\' : '/'
  const rel = relPosix.replace(/\//g, sep)
  return `${root}${sep}${rel}`
}

export interface UseCodeWorkspaceFileTreeContextMenuOptions {
  /** 工作区本地根路径（绝对路径） */
  rootAbs: string | null
  /** 资源管理器根节点的 key（非磁盘相对路径） */
  rootKey: string
  refreshFileTree: () => Promise<void>
  remapEntryPath: (oldPath: string, newPath: string) => void
  /** 删除后关闭相关编辑器标签等 */
  onPathsRemoved?: (paths: string[]) => void
}

/**
 * @param options - 根路径、根节点 key 与刷新回调
 * @param deps - 宿主注入的 Electron 桥
 */
export function useCodeWorkspaceFileTreeContextMenu(
  options: UseCodeWorkspaceFileTreeContextMenuOptions,
  deps: CodeWorkspaceElectronDeps,
) {
  const t = useCodeWorkspaceText()

  /** 正在原地重命名的相对路径；非空时树节点用可编辑文本 */
  const [renamingPath, setRenamingPathState] = useState<string | null>(null)
  const renamingPathRef = useRef<string | null>(null)

  const optionsRef = useRef(options)
  optionsRef.current = options

  const setRenamingPath = useCallback((path: string | null) => {
    renamingPathRef.current = path
    setRenamingPathState(path)
  }, [])

  const runFsOp = useCallback(
    async (
      rootAbs: string,
      op: 'copy' | 'move' | 'rename' | 'delete',
      fromRel: string,
      extra?: { destDirRel?: string; newName?: string },
    ): Promise<string | null> => {
      const api = deps.getElectronApi()
      if (!api?.projectFsOp) {
        showMessage(t('codeWorkspace.fileOps.fsOpUnsupported'), 'error')
        return null
      }
      const res = await api.projectFsOp({
        rootAbsPath: rootAbs,
        op,
        fromRel,
        ...extra,
      })
      if (!res.ok) {
        showMessage(res.error, 'error')
        return null
      }
      return res.path
    },
    [deps, t],
  )

  const afterFsChange = useCallback(async (oldPath: string, newPath: string) => {
    optionsRef.current.remapEntryPath(oldPath, newPath)
    await optionsRef.current.refreshFileTree()
  }, [])

  const afterDelete = useCallback(async (path: string) => {
    optionsRef.current.onPathsRemoved?.([path])
    await optionsRef.current.refreshFileTree()
  }, [])

  const revealInExplorer = useCallback(
    async (relPath: string | null) => {
      const root = String(optionsRef.current.rootAbs ?? '').trim()
      if (!root) {
        showMessage(t('codeWorkspace.fileOps.noWorkspaceRoot'), 'warning')
        return
      }
      const api = deps.getElectronApi()
      if (!api?.showPathInFolder) {
        showMessage(t('codeWorkspace.fileOps.revealUnsupported'), 'error')
        return
      }
      const abs = joinRootAbs(root, relPath ?? '')
      const res = await api.showPathInFolder(abs)
      if (res && 'ok' in res && res.ok === false) {
        showMessage(
          res.error || t('codeWorkspace.fileOps.revealFailed'),
          'error',
        )
      }
    },
    [deps, t],
  )

  const copyPath = useCallback(async (path: string) => {
    const root = optionsRef.current.rootAbs
    if (!root) return
    fsClipboard = { rootAbs: root, mode: 'copy', paths: [path] }
  }, [])

  const cutPath = useCallback(async (path: string) => {
    const root = optionsRef.current.rootAbs
    if (!root) return
    fsClipboard = { rootAbs: root, mode: 'cut', paths: [path] }
  }, [])

  const pasteTo = useCallback(
    async (targetDirRel: string) => {
      const root = optionsRef.current.rootAbs
      if (!root || !fsClipboard || fsClipboard.rootAbs !== root) return
      if (!canPasteTo(root, targetDirRel)) {
        showMessage(t('codeWorkspace.fileOps.pasteInvalidTarget'), 'warning')
        return
      }
      const fromRel = fsClipboard.paths[0]
      if (!fromRel) return
      const mode = fsClipboard.mode
      const newPath = await runFsOp(
        root,
        mode === 'cut' ? 'move' : 'copy',
        fromRel,
        { destDirRel: targetDirRel },
      )
      if (!newPath) return
      if (mode === 'cut') {
        fsClipboard = null
        await afterFsChange(fromRel, newPath)
      } else {
        await optionsRef.current.refreshFileTree()
      }
    },
    [t, runFsOp, afterFsChange],
  )

  const deletePath = useCallback(
    async (path: string, isDirectory: boolean) => {
      const root = optionsRef.current.rootAbs
      if (!root) return
      const name = pathBasename(path) || path
      const result = await showConfirmDialog({
        title: isDirectory
          ? t('codeWorkspace.fileOps.deleteDirectoryTitle')
          : t('codeWorkspace.fileOps.deleteFileTitle'),
        message: isDirectory
          ? t('codeWorkspace.fileOps.deleteDirectoryMessage', { name })
          : t('codeWorkspace.fileOps.deleteFileMessage', { name }),
        confirmText: t('codeWorkspace.fileOps.menu.delete'),
        confirmType: 'danger',
      })
      if (result !== 'confirm') return
      const deleted = await runFsOp(root, 'delete', path)
      if (!deleted) return
      await afterDelete(path)
    },
    [t, runFsOp, afterDelete],
  )

  const beginRename = useCallback(
    (path: string) => {
      setRenamingPath(path)
    },
    [setRenamingPath],
  )

  const cancelRename = useCallback(() => {
    setRenamingPath(null)
  }, [setRenamingPath])

  /** 供原地编辑组件 `asyncModify`：成功返回 true */
  const commitRename = useCallback(
    async (newNameRaw: string): Promise<boolean> => {
      const root = optionsRef.current.rootAbs
      const fromRel = renamingPathRef.current
      if (!root || !fromRel) return false
      const newName = String(newNameRaw ?? '').trim()
      const currentName = pathBasename(fromRel)
      if (!newName || newName === currentName) {
        setRenamingPath(null)
        return true
      }
      if (/[/\\:\0]/.test(newName) || newName === '.' || newName === '..') {
        showMessage(t('codeWorkspace.fileOps.invalidName'), 'warning')
        return false
      }
      const newPath = await runFsOp(root, 'rename', fromRel, { newName })
      if (!newPath) return false
      setRenamingPath(null)
      await afterFsChange(fromRel, newPath)
      return true
    },
    [t, runFsOp, afterFsChange, setRenamingPath],
  )

  const buildMenuItems = useCallback(
    (node: CwTreeNode, rootAbs: string | null): CwContextMenuItem[] => {
      const rel = nodeRelPath(node, optionsRef.current.rootKey)
      const targetDir = pasteTargetDirRel(node, optionsRef.current.rootKey)
      const canPaste = canPasteTo(rootAbs, targetDir)
      const hasSource = Boolean(rel)

      return [
        {
          key: 'reveal',
          label: t('codeWorkspace.fileOps.menu.reveal'),
          dividerAfter: true,
        },
        {
          key: 'cut',
          label: t('codeWorkspace.fileOps.menu.cut'),
          shortcut: 'Ctrl+X',
          disabled: !hasSource,
        },
        {
          key: 'copy',
          label: t('codeWorkspace.fileOps.menu.copy'),
          shortcut: 'Ctrl+C',
          disabled: !hasSource,
        },
        {
          key: 'paste',
          label: t('codeWorkspace.fileOps.menu.paste'),
          shortcut: 'Ctrl+V',
          disabled: !canPaste,
        },
        {
          key: 'rename',
          label: t('codeWorkspace.fileOps.menu.rename'),
          shortcut: 'F2',
          disabled: !hasSource,
          dividerAfter: true,
        },
        {
          key: 'delete',
          label: t('codeWorkspace.fileOps.menu.delete'),
          shortcut: 'Delete',
          danger: true,
          disabled: !hasSource,
        },
      ]
    },
    [t],
  )

  const handleAction = useCallback(
    async (
      action: FileTreeContextMenuAction,
      node: CwTreeNode,
      rel: string | null,
    ) => {
      if (action === 'reveal') {
        await revealInExplorer(rel)
        return
      }
      if (action === 'paste') {
        await pasteTo(pasteTargetDirRel(node, optionsRef.current.rootKey))
        return
      }
      if (!rel) return
      if (action === 'copy') await copyPath(rel)
      else if (action === 'cut') await cutPath(rel)
      else if (action === 'rename') beginRename(rel)
      else if (action === 'delete') await deletePath(rel, isDirectoryNode(node))
    },
    [revealInExplorer, pasteTo, copyPath, cutPath, beginRename, deletePath],
  )

  const openFileTreeContextMenu = useCallback(
    (node: CwTreeNode, event: MouseEvent) => {
      event.preventDefault()
      event.stopPropagation()

      const rootAbs = optionsRef.current.rootAbs
      if (!rootAbs) return

      const rel = nodeRelPath(node, optionsRef.current.rootKey)

      showCwContextMenu({
        x: event.clientX,
        y: event.clientY,
        items: buildMenuItems(node, rootAbs),
        event,
        appearance: 'plain',
        onSelect: (key) => {
          void handleAction(key as FileTreeContextMenuAction, node, rel)
        },
      })
    },
    [buildMenuItems, handleAction],
  )

  return {
    openFileTreeContextMenu,
    renamingPath,
    setRenamingPath,
    commitRename,
    cancelRename,
  }
}