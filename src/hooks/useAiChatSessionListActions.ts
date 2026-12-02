import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  loadAiChatPinnedSessionIdsFromBrowserStorage,
  saveAiChatPinnedSessionIdsToBrowserStorage,
  sortAiChatSessionsByPin,
} from '@zengchaowu/shared/functions/ai/aiChatSessionPins'
import { resolveAiChatSessionFromListById } from '@zengchaowu/shared/functions/ai/aiChatSessionListDom'
import { apiErrorMessageFrom } from '@zengchaowu/shared/functions/api/apiErrorMessageFrom'
import { clearDocumentSelection } from '@zengchaowu/shared/functions/dom/domDocumentSelection'
import { showCwContextMenu } from '../components/CwContextMenu/showCwContextMenu'
import type { CwContextMenuItem } from '../components/CwContextMenu/types'
import { showCwToast } from '../components/CwToast/showCwToast'
import { showAiChatSessionRenameDialog } from '../components/BsAiChatSessionRenameDialog/showAiChatSessionRenameDialog'
import { useCommonChatKitText } from '../i18n/domains/commonChatKit'

/** 会话选择 / 置顶 / 重命名 / 删除的依赖（由宿主注入接口与 chat-kit 能力） */
export interface AiChatSessionListActionsDeps<S> {
  updateSession: (id: string, patch: { title: string }) => Promise<Partial<S>>
  storage: Storage | null
  /** 右键菜单关闭后的确认框（chat-kit 提供） */
  showConfirmAfterContextMenu: (opts: {
    title: string
    message: string
    confirmText: string
    cancelText: string
    confirmType: 'danger'
  }) => Promise<string>
  /** 弹窗小节标题类名（chat-kit 布局常量） */
  dialogSectionTitleClass: string
  /** 会话右键菜单项构建（业务侧提供） */
  buildMenuItems: (session: S, opts: { pinned: boolean }) => unknown[]
  /** 从列表事件目标解析会话 id（shared 的 DOM 解析封装） */
  resolveSessionIdFromTarget: (target: unknown) => string | null
}

/** 会话列表 hook 的入参；Vue 版直接改写 `sessions` ref，React 版通过回调回写 */
export interface UseAiChatSessionListActionsOptions<
  S extends { id: string; title?: string | null },
> {
  sessions: S[]
  activeSessionId: string | null
  /** 会话数组变更（排序 / 重命名后回写宿主 state） */
  onSessionsChange: (next: S[]) => void
  onRemoveSession: (id: string) => boolean | Promise<boolean>
  onRemoveSessions: (ids: string[]) => Promise<string[]>
  onAfterSessionsMutated?: () => void
}

/** 会话列表选择 / 置顶 / 重命名 / 删除逻辑（React 版） */
export function useAiChatSessionListActions<
  S extends { id: string; title?: string | null },
>(
  options: UseAiChatSessionListActionsOptions<S>,
  deps: AiChatSessionListActionsDeps<S>,
) {
  const t = useCommonChatKitText()

  const [pinnedSessionIds, setPinnedSessionIds] = useState<Set<string>>(() =>
    loadAiChatPinnedSessionIdsFromBrowserStorage(deps.storage),
  )
  const pinnedRef = useRef(pinnedSessionIds)
  pinnedRef.current = pinnedSessionIds

  const [sessionSelectionActive, setSessionSelectionActive] = useState(false)
  const [selectedSessionIds, setSelectedSessionIds] = useState<string[]>([])

  const sessionsRef = useRef(options.sessions)
  sessionsRef.current = options.sessions
  const onSessionsChangeRef = useRef(options.onSessionsChange)
  onSessionsChangeRef.current = options.onSessionsChange

  const sortedSessions = useMemo(
    () => sortAiChatSessionsByPin(options.sessions, pinnedSessionIds),
    [options.sessions, pinnedSessionIds],
  )
  const sortedRef = useRef(sortedSessions)
  sortedRef.current = sortedSessions

  /** 按置顶偏好排序给定列表（不写回宿主 state） */
  const sortSessions = useCallback(
    (list: S[]) => sortAiChatSessionsByPin(list, pinnedRef.current),
    [],
  )

  const applySessionSort = useCallback(() => {
    onSessionsChangeRef.current(
      sortAiChatSessionsByPin(sessionsRef.current, pinnedRef.current),
    )
  }, [])

  const isSessionPinned = useCallback(
    (id: string) => pinnedSessionIds.has(id),
    [pinnedSessionIds],
  )

  const persistPins = useCallback(() => {
    saveAiChatPinnedSessionIdsToBrowserStorage(deps.storage, pinnedRef.current)
    applySessionSort()
  }, [deps.storage, applySessionSort])

  const exitSessionSelection = useCallback(() => {
    setSessionSelectionActive(false)
    setSelectedSessionIds([])
  }, [])

  const enterSessionSelection = useCallback((seedId?: string) => {
    setSessionSelectionActive(true)
    setSelectedSessionIds(seedId ? [seedId] : [])
  }, [])

  const toggleSessionSelected = useCallback((id: string) => {
    setSelectedSessionIds((prev) => {
      const cur = new Set(prev)
      if (cur.has(id)) cur.delete(id)
      else cur.add(id)
      return [...cur]
    })
  }, [])

  const toggleSelectAllSessions = useCallback(() => {
    const ids = sortedRef.current.map((s) => s.id)
    if (ids.length === 0) {
      setSelectedSessionIds([])
      return
    }
    setSelectedSessionIds((prev) => {
      const cur = new Set(prev)
      const allOn = ids.every((id) => cur.has(id))
      return allOn ? [] : [...ids]
    })
  }, [])

  const isAllSessionsSelected = useMemo(() => {
    const ids = sortedSessions.map((s) => s.id)
    return (
      ids.length > 0 && ids.every((id) => selectedSessionIds.includes(id))
    )
  }, [sortedSessions, selectedSessionIds])

  const activeSessionContextMenuCloseRef = useRef<(() => void) | null>(null)
  const sessionContextMenuTargetRef = useRef<S | null>(null)

  const closeSharedSessionContextMenu = useCallback(() => {
    activeSessionContextMenuCloseRef.current?.()
    activeSessionContextMenuCloseRef.current = null
  }, [])

  const openRenameDialog = useCallback(
    (session: S) => {
      showAiChatSessionRenameDialog({
        initialTitle: session.title || t('commonChatKit.sessionList.untitled'),
        title: t('commonChatKit.sessionList.renameTitle'),
        headerClass: deps.dialogSectionTitleClass,
        async onConfirm(title: string) {
          try {
            const updated = await deps.updateSession(session.id, { title })
            const current = sessionsRef.current
            const idx = current.findIndex((s) => s.id === session.id)
            if (idx >= 0) {
              const next = [...current]
              next[idx] = { ...current[idx]!, ...updated } as S
              onSessionsChangeRef.current(next)
            }
            onSessionsChangeRef.current(
              sortAiChatSessionsByPin(
                sessionsRef.current,
                pinnedRef.current,
              ),
            )
            options.onAfterSessionsMutated?.()
            showCwToast({
              message: t('commonChatKit.sessionList.renamed'),
              type: 'text',
            })
            return true
          } catch (e) {
            const msg = apiErrorMessageFrom(e)
            if (msg) showCwToast({ message: msg, type: 'text' })
            return false
          }
        },
      })
    },
    [deps, options, t],
  )

  const deleteSessionsByIds = useCallback(
    async (ids: string[]) => {
      const unique = [...new Set(ids.map((id) => id.trim()).filter(Boolean))]
      if (unique.length === 0) return
      const firstId = unique[0]
      const deleted =
        unique.length === 1 && firstId
          ? (await options.onRemoveSession(firstId))
            ? unique
            : []
          : await options.onRemoveSessions(unique)
      if (deleted.length === 0) return
      const dropped = new Set(deleted)
      const nextPins = new Set(pinnedRef.current)
      for (const id of dropped) nextPins.delete(id)
      setPinnedSessionIds(nextPins)
      pinnedRef.current = nextPins
      persistPins()
      const left = selectedSessionIds.filter((id) => !dropped.has(id))
      setSelectedSessionIds(left)
      if (left.length === 0) exitSessionSelection()
    },
    [options, persistPins, selectedSessionIds, exitSessionSelection],
  )

  const onSessionMenuSelect = useCallback(
    async (key: string, session: S) => {
      switch (key) {
        case 'pin': {
          const next = new Set(pinnedRef.current)
          next.add(session.id)
          setPinnedSessionIds(next)
          pinnedRef.current = next
          persistPins()
          showCwToast({
            message: t('commonChatKit.sessionList.pinned'),
            type: 'text',
          })
          break
        }
        case 'unpin': {
          const next = new Set(pinnedRef.current)
          next.delete(session.id)
          setPinnedSessionIds(next)
          pinnedRef.current = next
          persistPins()
          showCwToast({
            message: t('commonChatKit.sessionList.unpinned'),
            type: 'text',
          })
          break
        }
        case 'rename':
          openRenameDialog(session)
          break
        case 'multi-select':
          enterSessionSelection(session.id)
          break
        case 'delete': {
          const confirmResult = await deps.showConfirmAfterContextMenu({
            title: t('commonChatKit.sessionList.deleteTitle'),
            message: t('commonChatKit.sessionList.deleteConfirm'),
            confirmText: t('commonChatKit.common.delete'),
            cancelText: t('commonChatKit.common.cancel'),
            confirmType: 'danger',
          })
          if (confirmResult !== 'confirm') return
          await deleteSessionsByIds([session.id])
          break
        }
      }
    },
    [deps, t, persistPins, openRenameDialog, enterSessionSelection, deleteSessionsByIds],
  )

  const onSharedSessionContextMenuSelect = useCallback(
    async (key: string) => {
      const session = sessionContextMenuTargetRef.current
      if (!session) return
      await onSessionMenuSelect(key, session)
    },
    [onSessionMenuSelect],
  )

  const openSessionContextMenuAt = useCallback(
    (session: S, clientX: number, clientY: number) => {
      clearDocumentSelection()
      closeSharedSessionContextMenu()
      sessionContextMenuTargetRef.current = session
      const items = deps.buildMenuItems(session, {
        pinned: pinnedRef.current.has(session.id),
      })
      const { close } = showCwContextMenu({
        x: clientX,
        y: clientY,
        items: items as CwContextMenuItem[],
        appearance: 'glass-frosted',
        onSelect: (key) => onSharedSessionContextMenuSelect(key),
        onClose: () => {
          activeSessionContextMenuCloseRef.current = null
        },
      })
      activeSessionContextMenuCloseRef.current = close
    },
    [deps, closeSharedSessionContextMenu, onSharedSessionContextMenuSelect],
  )

  const onSessionListContextMenu = useCallback(
    async (e: MouseEvent) => {
      const id = deps.resolveSessionIdFromTarget(e.target)
      if (!id) return
      const session = resolveAiChatSessionFromListById(
        sessionsRef.current,
        id,
      ) as S | null
      if (!session) return
      e.preventDefault()
      openSessionContextMenuAt(session, e.clientX, e.clientY)
    },
    [deps, openSessionContextMenuAt],
  )

  const batchDeleteSelectedSessions = useCallback(async () => {
    const ids = [...selectedSessionIds]
    if (ids.length === 0) return
    const confirmResult = await deps.showConfirmAfterContextMenu({
      title: t('commonChatKit.sessionList.deleteTitle'),
      message: t('commonChatKit.sessionList.batchDeleteConfirm', {
        count: ids.length,
      }),
      confirmText: t('commonChatKit.common.delete'),
      cancelText: t('commonChatKit.common.cancel'),
      confirmType: 'danger',
    })
    if (confirmResult !== 'confirm') return
    await deleteSessionsByIds(ids)
  }, [deps, t, selectedSessionIds, deleteSessionsByIds])

  const onLoadSessionsComplete = useCallback(() => {
    applySessionSort()
  }, [applySessionSort])

  // 卸载时关掉仍打开的右键菜单，避免命令式宿主残留
  useEffect(
    () => () => {
      activeSessionContextMenuCloseRef.current?.()
      activeSessionContextMenuCloseRef.current = null
    },
    [],
  )

  return {
    closeSharedSessionContextMenu,
    sortedSessions,
    pinnedSessionIds,
    isSessionPinned,
    sessionSelectionActive,
    selectedSessionIds,
    isAllSessionsSelected,
    exitSessionSelection,
    toggleSessionSelected,
    toggleSelectAllSessions,
    batchDeleteSelectedSessions,
    onSessionListContextMenu,
    onLoadSessionsComplete,
    applySessionSort,
    sortSessions,
  }
}