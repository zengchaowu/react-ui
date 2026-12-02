/**
 * 代码工作区左侧「文件目录树」的状态与操作。
 *
 * 职责：
 * - 按目录懒加载文件树
 * - 当前选中文件（selectedPath）的管理
 * - 已打开编辑器标签（openEditorPaths）的管理
 *
 * Vue `useCodeWorkspaceFileTree` 的 React 移植：
 * - 所有 ref 改为 state（对外暴露 `setXxx` 写入口）+ ref 镜像（供异步回调读最新值）
 * - `computed` → `useMemo`，`watch(treeSelectedKeys)` → `useEffect`（用「被抑制的键」快照代替布尔标记）
 * - shared 的 `createCodeWorkspaceTreeTabActions` 依赖 Vue `Ref`，此处按同一逻辑改写为读写函数版
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CwTreeNode } from '../components/CwTree'
import { showMessage } from '../utils/appMessage'
import { getLanguageFromExtension as tpCodeEditorLanguageFromPath } from '@zengchaowu/shared/functions/code/getLanguageFromExtension'
import type {
  CodeWorkspaceElectronDeps,
  CodeWorkspaceProjectDirEntry,
} from '@zengchaowu/shared/types/codeWorkspace/electronApi'
import {
  projectUsesDisk,
  projectViewerLocalRootPath,
} from '@zengchaowu/shared/functions/im/imCodeProjectPath'
import { pathBasename } from '@zengchaowu/shared/functions/path/pathBasename'
import { parseGitDiffTabKey } from '@zengchaowu/shared/functions/codeWorkspace/gitDiffTab'
import { useCodeWorkspaceText } from '../i18n/domains/codeWorkspace'

/** 资源管理器最外层工作区根节点（非磁盘相对路径） */
export const CODE_WORKSPACE_TREE_ROOT_KEY = '__cw_ws_root__'

/** 仅需具备机器绑定与本地根路径的项目对象 */
type CodeWorkspaceDiskProject = NonNullable<
  Parameters<typeof projectUsesDisk>[0]
>

type ProjectDirEntry = CodeWorkspaceProjectDirEntry

function sortDirEntries(entries: ProjectDirEntry[]): ProjectDirEntry[] {
  return [...entries].sort((a, b) => {
    const ad = a.kind === 'directory' ? 0 : 1
    const bd = b.kind === 'directory' ? 0 : 1
    if (ad !== bd) return ad - bd
    return a.name.localeCompare(b.name, 'zh-CN')
  })
}

function entryToTreeNode(entry: ProjectDirEntry): CwTreeNode {
  const node: CwTreeNode =
    entry.kind === 'directory'
      ? { key: entry.path, label: entry.name, isLeaf: false }
      : { key: entry.path, label: entry.name, isLeaf: true, selectable: true }
  if (entry.ignored) node.ignored = true
  if (entry.submodule) node.submodule = true
  return node
}

/** 单子目录压缩链上的展示分段（对齐 VS Code compact folders） */
export type CodeWorkspaceCompactSegments = string[]

const COMPACT_FOLDER_MAX_DEPTH = 24

function workspaceRootLabel(
  project: CodeWorkspaceDiskProject | null,
  rootAbs: string,
): string {
  const fromProject = String(project?.name ?? '').trim()
  if (fromProject) return fromProject.toUpperCase()
  const base = pathBasename(rootAbs.replace(/\\/g, '/').replace(/\/+$/, ''))
  return (base || 'Workspace').toUpperCase()
}

function listRelFromTreeNodeKey(key: unknown): string {
  const raw = String(key ?? '').trim()
  if (!raw || raw === CODE_WORKSPACE_TREE_ROOT_KEY) return ''
  return raw
}

/**
 * 第一次展开文件夹时：若其下只有唯一子目录，沿链压缩展示（`src \\ app`），
 * 并返回链末端目录的真实子项。不在「列出同级」时预探测，避免未打开就 listDir。
 */
async function compactOnFirstOpen(
  node: CwTreeNode,
  startRel: string,
  listDir: (rel: string) => Promise<ProjectDirEntry[]>,
): Promise<{ listRel: string; entries: ProjectDirEntry[] }> {
  let listRel = startRel
  let entries = await listDir(listRel)
  // 工作区根不压缩自身标签
  if (!startRel || startRel === '') {
    return { listRel, entries }
  }

  const segments: string[] = [pathBasename(startRel) || String(node.label ?? '')]
  let ignored = Boolean(node.ignored)
  let submodule = Boolean(node.submodule)

  for (let depth = 0; depth < COMPACT_FOLDER_MAX_DEPTH; depth += 1) {
    if (entries.length !== 1 || entries[0]?.kind !== 'directory') break
    const only = entries[0]
    segments.push(only.name)
    listRel = only.path
    if (only.ignored) ignored = true
    if (only.submodule) submodule = true
    entries = await listDir(listRel)
  }

  if (segments.length > 1) {
    node.label = segments.join(' \\ ')
    node.compactSegments = segments
    if (ignored) node.ignored = true
    if (submodule) node.submodule = true
  }

  return { listRel, entries }
}

/** 编辑器标签操作所需依赖（对齐 shared `createCodeWorkspaceTreeTabActions`，Vue Ref 改为读写函数） */
interface TreeTabActionsBridge {
  getSelectedPath: () => string | null
  setSelectedPath: (path: string | null) => void
  getTreeSelectedKeys: () => (string | number)[]
  setTreeSelectedKeys: (keys: (string | number)[]) => void
  getOpenEditorPaths: () => string[]
  setOpenEditorPaths: (paths: string[]) => void
  getPreviewEditorPath: () => string | null
  setPreviewEditorPath: (path: string | null) => void
  directoryPathSet: Set<string>
  isExplorerDirectoryPath: (path: string | null | undefined) => boolean
  setTreeSelectedKeysSilent: (keys: (string | number)[]) => void
}

/** 编辑器标签（预览 / 固定 / 关闭 / 重命名同步）操作工厂（React 版） */
function createTreeTabActions(deps: TreeTabActionsBridge) {
  function clearPreviewIf(path: string) {
    if (deps.getPreviewEditorPath() === path) deps.setPreviewEditorPath(null)
  }

  /** 固定标签：退出预览态（双击文件 / 开始编辑） */
  function pinOpenEditorTab(path: string) {
    const p = path.trim()
    if (!p || deps.isExplorerDirectoryPath(p)) return
    const open = deps.getOpenEditorPaths()
    if (!open.includes(p)) deps.setOpenEditorPaths([...open, p])
    clearPreviewIf(p)
  }

  function closeOpenEditor(path: string) {
    clearPreviewIf(path)
    const open = deps.getOpenEditorPaths()
    const idx = open.indexOf(path)
    const list = open.filter((p) => p !== path)
    deps.setOpenEditorPaths(list)
    if (deps.getSelectedPath() !== path) return
    let next: string | null = null
    if (list.length === 0) next = null
    else if (idx <= 0) next = list[0] ?? null
    else next = list[idx - 1] ?? list[list.length - 1] ?? null
    deps.setSelectedPath(next)
  }

  function closeOtherOpenEditors(keepPath: string) {
    const keep = keepPath.trim()
    if (!keep || !deps.getOpenEditorPaths().includes(keep)) return
    deps.setOpenEditorPaths([keep])
    deps.setSelectedPath(keep)
    // 保留的标签视为固定
    deps.setPreviewEditorPath(null)
  }

  function closeOpenEditorsToTheRight(path: string) {
    const open = deps.getOpenEditorPaths()
    const idx = open.indexOf(path)
    if (idx < 0) return
    const list = open.slice(0, idx + 1)
    deps.setOpenEditorPaths(list)
    const preview = deps.getPreviewEditorPath()
    if (preview && !list.includes(preview)) deps.setPreviewEditorPath(null)
    const selected = deps.getSelectedPath()
    if (selected && !list.includes(selected)) deps.setSelectedPath(path)
  }

  function closeAllOpenEditors() {
    deps.setOpenEditorPaths([])
    deps.setPreviewEditorPath(null)
    deps.setSelectedPath(null)
  }

  /** 重命名/移动后同步编辑器标签与树选中路径 */
  function remapEntryPath(oldPath: string, newPath: string) {
    const oldP = oldPath.replace(/\\/g, '/')
    const newP = newPath.replace(/\\/g, '/')
    if (deps.directoryPathSet.has(oldP)) {
      deps.directoryPathSet.delete(oldP)
      deps.directoryPathSet.add(newP)
    }
    const remapOne = (p: string) => {
      if (p === oldP) return newP
      if (p.startsWith(`${oldP}/`)) return newP + p.slice(oldP.length)
      return p
    }
    deps.setOpenEditorPaths(deps.getOpenEditorPaths().map(remapOne))
    const preview = deps.getPreviewEditorPath()
    if (preview) deps.setPreviewEditorPath(remapOne(preview))
    const selected = deps.getSelectedPath()
    if (selected) deps.setSelectedPath(remapOne(selected))
    const treeKeys = deps.getTreeSelectedKeys()
    if (treeKeys.length > 0) {
      deps.setTreeSelectedKeys(treeKeys.map((k) => remapOne(String(k))))
    }
  }

  /**
   * 打开编辑器标签。
   * - preview: 若已有预览标签则替换之；已固定打开的路径不再降为预览
   * - 非 preview: 追加/固定
   */
  function ensureOpenEditorTab(path: string, opts?: { preview?: boolean }) {
    if (deps.isExplorerDirectoryPath(path)) return
    const asPreview = opts?.preview === true
    if (!asPreview) {
      pinOpenEditorTab(path)
      return
    }
    const open = deps.getOpenEditorPaths()
    if (open.includes(path)) return
    const prev = deps.getPreviewEditorPath()
    if (prev && prev !== path && open.includes(prev)) {
      deps.setOpenEditorPaths(open.map((p) => (p === prev ? path : p)))
    } else {
      deps.setOpenEditorPaths([...open, path])
    }
    deps.setPreviewEditorPath(path)
  }

  /** 当 selectedPath 从外部改变时，同步 treeSelectedKeys 和 openEditorPaths */
  function onSelectedPathExternalChange(path: string | null) {
    // Settings：固定单一标签，不改目录树高亮
    if (path && path.startsWith('settings:')) {
      pinOpenEditorTab(path)
      return
    }
    // Agent Browser：每个网页一个标签（agent-browser:<tabId>）
    if (path && path.startsWith('agent-browser:')) {
      pinOpenEditorTab(path)
      return
    }
    // Diff：复用单一标签（替换已有 gitdiff:*），避免每点一个变更就新开 tab
    if (path && path.startsWith('gitdiff:')) {
      const list = deps.getOpenEditorPaths()
      const existingIdx = list.findIndex((p) => p.startsWith('gitdiff:'))
      if (existingIdx >= 0) {
        const prevKey = list[existingIdx]!
        if (prevKey !== path) {
          const next = [...list]
          next[existingIdx] = path
          deps.setOpenEditorPaths(next)
          if (deps.getPreviewEditorPath() === prevKey) {
            deps.setPreviewEditorPath(path)
          }
        }
      } else {
        ensureOpenEditorTab(path, { preview: true })
      }
      return
    }
    // 目录选中只改树高亮，不当作编辑器文件打开
    if (deps.isExplorerDirectoryPath(path)) {
      const want: (string | number)[] = path ? [path] : []
      const current = deps.getTreeSelectedKeys()
      if (
        current.length !== want.length ||
        (want.length > 0 && String(current[0]) !== String(want[0]))
      ) {
        deps.setTreeSelectedKeysSilent(want)
      }
      return
    }
    const want: (string | number)[] = path ? [path] : []
    const current = deps.getTreeSelectedKeys()
    if (
      current.length !== want.length ||
      (want.length > 0 && String(current[0]) !== String(want[0]))
    ) {
      deps.setTreeSelectedKeys(want)
    }
    // 普通文件：单击以预览态打开（可被下一次单击替换）
    if (path) ensureOpenEditorTab(path, { preview: true })
  }

  return {
    pinOpenEditorTab,
    closeOpenEditor,
    closeOtherOpenEditors,
    closeOpenEditorsToTheRight,
    closeAllOpenEditors,
    remapEntryPath,
    onSelectedPathExternalChange,
  }
}

export interface UseCodeWorkspaceFileTreeOptions<
  P extends CodeWorkspaceDiskProject,
> {
  project: P | null
}

/**
 * @param options - 项目（读取本机根路径与名称）
 * @param deps - 宿主注入的 Electron 桥
 */
export function useCodeWorkspaceFileTree<P extends CodeWorkspaceDiskProject>(
  options: UseCodeWorkspaceFileTreeOptions<P>,
  deps: CodeWorkspaceElectronDeps,
) {
  const t = useCodeWorkspaceText()

  const optionsRef = useRef(options)
  optionsRef.current = options

  const [treeData, setTreeDataState] = useState<CwTreeNode[]>([])
  const treeDataRef = useRef(treeData)
  const setTreeData = useCallback((next: CwTreeNode[]) => {
    treeDataRef.current = next
    setTreeDataState(next)
  }, [])

  /** 硬重置：树组件 remount（换绑目录等） */
  const [treeReloadToken, setTreeReloadTokenState] = useState(0)
  const treeReloadTokenRef = useRef(0)
  const setTreeReloadToken = useCallback((next: number) => {
    treeReloadTokenRef.current = next
    setTreeReloadTokenState(next)
  }, [])
  /** 软刷新：保留展开，失效懒加载并重拉已展开目录 */
  const [treeLazyReloadToken, setTreeLazyReloadTokenState] = useState(0)
  const treeLazyReloadTokenRef = useRef(0)
  const setTreeLazyReloadToken = useCallback((next: number) => {
    treeLazyReloadTokenRef.current = next
    setTreeLazyReloadTokenState(next)
  }, [])

  const [selectedPath, setSelectedPathState] = useState<string | null>(null)
  const selectedPathRef = useRef<string | null>(null)
  const setSelectedPath = useCallback((path: string | null) => {
    selectedPathRef.current = path
    setSelectedPathState(path)
  }, [])

  const [treeSelectedKeys, setTreeSelectedKeysState] = useState<
    (string | number)[]
  >([])
  const treeSelectedKeysRef = useRef<(string | number)[]>([])
  const setTreeSelectedKeys = useCallback((keys: (string | number)[]) => {
    treeSelectedKeysRef.current = keys
    setTreeSelectedKeysState(keys)
  }, [])

  const [openEditorPaths, setOpenEditorPathsState] = useState<string[]>([])
  const openEditorPathsRef = useRef<string[]>([])
  const setOpenEditorPaths = useCallback((paths: string[]) => {
    openEditorPathsRef.current = paths
    setOpenEditorPathsState(paths)
  }, [])

  /**
   * 预览标签（对齐 VS Code）：单击文件打开/替换；双击或编辑后固定。
   * 为 null 表示当前没有预览态标签。
   */
  const [previewEditorPath, setPreviewEditorPathState] = useState<string | null>(
    null,
  )
  const previewEditorPathRef = useRef<string | null>(null)
  const setPreviewEditorPath = useCallback((path: string | null) => {
    previewEditorPathRef.current = path
    setPreviewEditorPathState(path)
  }, [])

  /** 树选中键变更抑制：记录被静默写入的键快照（对齐 Vue 的 suppressTreeSelectionWatch） */
  const suppressedTreeKeysRef = useRef<(string | number)[] | null>(null)
  /** 已知目录相对路径（选中文件夹时只高亮树，不打开编辑器） */
  const directoryPathSetRef = useRef<Set<string>>(new Set())

  const rememberDirectoryPaths = useCallback((entries: ProjectDirEntry[]) => {
    for (const e of entries) {
      if (e.kind === 'directory' && e.path) directoryPathSetRef.current.add(e.path)
    }
  }, [])

  const findTreeNodeByKey = useCallback(
    (key: string, nodes: CwTreeNode[] = treeDataRef.current): CwTreeNode | null => {
      for (const n of nodes) {
        if (String(n.key) === key) return n
        if (n.children?.length) {
          const hit = findTreeNodeByKey(key, n.children)
          if (hit) return hit
        }
      }
      return null
    },
    [],
  )

  const isExplorerDirectoryPath = useCallback(
    (path: string | null | undefined): boolean => {
      const p = String(path ?? '').trim()
      if (!p || p === CODE_WORKSPACE_TREE_ROOT_KEY) return true
      if (directoryPathSetRef.current.has(p)) return true
      // 软刷新短暂窗口或遗漏登记时：看树上是否为目录节点
      const node = findTreeNodeByKey(p)
      return node != null && node.isLeaf === false
    },
    [findTreeNodeByKey],
  )

  const setTreeSelectedKeysSilent = useCallback(
    (keys: (string | number)[]) => {
      suppressedTreeKeysRef.current = keys
      setTreeSelectedKeys(keys)
    },
    [setTreeSelectedKeys],
  )

  const openEditorsNewestFirst = useMemo(
    () => [...openEditorPaths].reverse(),
    [openEditorPaths],
  )
  const editorLanguage = useMemo(() => {
    const diff = parseGitDiffTabKey(selectedPath)
    return tpCodeEditorLanguageFromPath(diff?.path ?? selectedPath)
  }, [selectedPath])
  const showFileTreeBindHint = useMemo(
    () => !!(options.project && !projectUsesDisk(options.project)),
    [options.project],
  )
  const codeWorkspaceTreeDropRoot = useMemo(
    () =>
      projectUsesDisk(options.project)
        ? projectViewerLocalRootPath(options.project)
        : null,
    [options.project],
  )
  const treeDropRootRef = useRef<string | null>(codeWorkspaceTreeDropRoot)
  treeDropRootRef.current = codeWorkspaceTreeDropRoot

  // ──────────── 目录加载 ────────────

  const listDirEntries = useCallback(
    async (relativePosixDir: string): Promise<ProjectDirEntry[]> => {
      const root = treeDropRootRef.current
      if (!root) return []
      const api = deps.getElectronApi()
      if (!api?.projectListDir) {
        showMessage(t('codeWorkspace.fileOps.listFailed'), 'error')
        return []
      }
      const res = await api.projectListDir(root.trim(), relativePosixDir)
      if (!res.ok) {
        showMessage(res.error, 'error')
        return []
      }
      return sortDirEntries(
        res.entries.map((e) => ({
          name: e.name,
          path: e.path,
          kind: e.kind,
          ignored: e.ignored === true,
          submodule: e.submodule === true,
        })),
      )
    },
    [deps, t],
  )

  const loadTreeChildren = useCallback(
    async (node: CwTreeNode): Promise<CwTreeNode[]> => {
      const startRel = listRelFromTreeNodeKey(node.key)
      const { listRel, entries } = await compactOnFirstOpen(
        node,
        startRel,
        listDirEntries,
      )
      if (listRel && listRel !== startRel) directoryPathSetRef.current.add(listRel)
      rememberDirectoryPaths(entries)
      // 子项一律先按字面展示；各自等第一次展开时再合并
      return entries.map(entryToTreeNode)
    },
    [listDirEntries, rememberDirectoryPaths],
  )

  /**
   * 刷新文件树。
   * - soft（默认）：更新根 children + lazyReloadToken，不 remount，保留展开/滚动
   * - remount：treeReloadToken++，整树重建（换绑根目录等）
   * - minIntervalMs：软刷新最短间隔（focus 回前台防抖节流）
   */
  const refreshTreeSeqRef = useRef(0)
  const lastSoftRefreshAtRef = useRef(0)

  const refreshFileTree = useCallback(
    async (refreshOptions?: { remount?: boolean; minIntervalMs?: number }) => {
      const remount = refreshOptions?.remount === true
      const minIntervalMs = refreshOptions?.minIntervalMs ?? 0
      if (!remount && minIntervalMs > 0) {
        if (Date.now() - lastSoftRefreshAtRef.current < minIntervalMs) return
      }
      const seq = (refreshTreeSeqRef.current += 1)
      const rootAbs = treeDropRootRef.current
      if (!rootAbs) {
        setTreeData([])
        setTreeReloadToken(treeReloadTokenRef.current + 1)
        directoryPathSetRef.current.clear()
        return
      }
      // 根默认展开：只列一层字面子项，不做同级 compact 预探测
      const rootEntries = await listDirEntries('')
      if (seq !== refreshTreeSeqRef.current) return
      // remount 才清空；软刷新保留已展开子目录路径，否则点文件夹会被当成文件打开（「不是文件」）
      if (remount) directoryPathSetRef.current.clear()
      rememberDirectoryPaths(rootEntries)
      const children = rootEntries.map(entryToTreeNode)
      setTreeData([
        {
          key: CODE_WORKSPACE_TREE_ROOT_KEY,
          label: workspaceRootLabel(optionsRef.current.project, rootAbs),
          isLeaf: false,
          labelStrong: true,
          children,
        },
      ])
      if (remount) {
        setTreeReloadToken(treeReloadTokenRef.current + 1)
      } else {
        lastSoftRefreshAtRef.current = Date.now()
        setTreeLazyReloadToken(treeLazyReloadTokenRef.current + 1)
      }
    },
    [
      listDirEntries,
      rememberDirectoryPaths,
      setTreeData,
      setTreeReloadToken,
      setTreeLazyReloadToken,
    ],
  )

  // ──────────── 编辑器标签管理 ────────────

  const tabActions = useMemo(
    () =>
      createTreeTabActions({
        getSelectedPath: () => selectedPathRef.current,
        setSelectedPath,
        getTreeSelectedKeys: () => treeSelectedKeysRef.current,
        setTreeSelectedKeys,
        getOpenEditorPaths: () => openEditorPathsRef.current,
        setOpenEditorPaths,
        getPreviewEditorPath: () => previewEditorPathRef.current,
        setPreviewEditorPath,
        directoryPathSet: directoryPathSetRef.current,
        isExplorerDirectoryPath,
        setTreeSelectedKeysSilent,
      }),
    [
      setSelectedPath,
      setTreeSelectedKeys,
      setOpenEditorPaths,
      setPreviewEditorPath,
      isExplorerDirectoryPath,
      setTreeSelectedKeysSilent,
    ],
  )

  // ──────────── 内部同步：树选中键 → 选中路径 ────────────

  /** 用户点击目录树节点 → 更新选中路径（文件夹只高亮，不切编辑器） */
  useEffect(() => {
    const suppressed = suppressedTreeKeysRef.current
    if (suppressed) {
      suppressedTreeKeysRef.current = null
      const same =
        suppressed.length === treeSelectedKeys.length &&
        suppressed.every((k, i) => String(k) === String(treeSelectedKeys[i]))
      if (same) return
    }
    const k = treeSelectedKeys[0]
    const path = k != null ? String(k) : null
    if (path === CODE_WORKSPACE_TREE_ROOT_KEY) return
    if (isExplorerDirectoryPath(path)) return
    if (path === selectedPathRef.current) return
    setSelectedPath(path)
  }, [treeSelectedKeys, isExplorerDirectoryPath, setSelectedPath])

  return {
    /** 供目录树渲染的根节点数据 */
    treeData,
    setTreeData,
    /** 硬重置 remount 树（换绑目录） */
    treeReloadToken,
    setTreeReloadToken,
    /** 软刷新：失效懒加载并重拉已展开目录 */
    treeLazyReloadToken,
    setTreeLazyReloadToken,
    /** 懒加载子目录 */
    loadTreeChildren,
    /** 当前选中文件的相对路径 */
    selectedPath,
    setSelectedPath,
    /** 目录树的选中键（与 selectedPath 双向同步） */
    treeSelectedKeys,
    setTreeSelectedKeys,
    /** Diff 标签同步树高亮（不切换选中路径） */
    setTreeSelectedKeysSilent,
    /** 已打开的文件路径列表（按打开时间先后） */
    openEditorPaths,
    setOpenEditorPaths,
    /** 预览态标签路径（单击打开；双击/编辑后固定） */
    previewEditorPath,
    setPreviewEditorPath,
    /** 固定编辑器标签（退出预览） */
    pinOpenEditorTab: tabActions.pinOpenEditorTab,
    /** 已打开文件路径列表（最新的在前） */
    openEditorsNewestFirst,
    /** 当前选中文件的编辑器语言 */
    editorLanguage,
    /** 是否应展示「绑定本地目录」提示 */
    showFileTreeBindHint,
    /** 允许拖放本机文件到树上的根目录（仅绑定磁盘的项目有效） */
    codeWorkspaceTreeDropRoot,
    /** 从磁盘刷新文件树根目录 */
    refreshFileTree,
    /** 关闭指定路径的编辑器标签 */
    closeOpenEditor: tabActions.closeOpenEditor,
    /** 关闭除指定路径外的编辑器标签 */
    closeOtherOpenEditors: tabActions.closeOtherOpenEditors,
    /** 关闭指定路径右侧的编辑器标签 */
    closeOpenEditorsToTheRight: tabActions.closeOpenEditorsToTheRight,
    /** 关闭全部编辑器标签 */
    closeAllOpenEditors: tabActions.closeAllOpenEditors,
    /** 重命名/移动后更新已打开路径 */
    remapEntryPath: tabActions.remapEntryPath,
    /** 当外部更改 selectedPath 时同步树相关状态 */
    onSelectedPathExternalChange: tabActions.onSelectedPathExternalChange,
  }
}