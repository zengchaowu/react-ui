import { useCallback, useEffect, useRef } from 'react'
import type { CwChatMessageComposerHandle } from '../../../components/CwChatMessageComposer/types'
import {
  getAdminImDb,
  imDbMapComposerDraftHtmlByConversation,
  imDbUpsertConversationComposerDraft,
} from '@zengchaowu/shared/functions/im/adminImDexie/facade'
import { normalizeImConversationId } from '@zengchaowu/shared/functions/im/imConversationId'
import { getAuthSub } from '@zengchaowu/shared/functions/auth/jwtSub'
import { composerDraftHasContent } from '@zengchaowu/shared/functions/im/imComposerDraft'
import {
  readComposerDraftHtml,
  writeComposerDraftHtml,
} from '../../../components/CwChatMessageComposer/chatComposerDraftUtils'
import {
  debounceWithCancel,
  type DebouncedWithCancel,
} from '@zengchaowu/shared/functions/performance/debounceWithCancel'

export interface UseChatConversationComposerDraftOptions {
  activeId: string | null
  isBelowMd: boolean
  /** 窄屏 list/detail 切换时输入框会卸载，须在此刻存草稿、回详情时再恢复 */
  mobileChatStack?: 'list' | 'detail'
  getDesktopComposer: () => CwChatMessageComposerHandle | null
  getMobileComposer: () => CwChatMessageComposerHandle | null
  /** 与 useChatViewConversationSync 共用，供列表摘要读取 [草稿] */
  getComposerDraftByConversation: () => Map<string, string>
  setComposerDraftByConversation: (next: Map<string, string>) => void
  refreshConversationsFromDexie?: () => Promise<void>
}

export interface UseChatConversationComposerDraftResult {
  loadComposerDraftsFromDexie: () => Promise<void>
  saveActiveComposerDraft: () => Promise<void>
  clearComposerDraft: (conversationId: string) => Promise<void>
}

const COMPOSER_DRAFT_AUTOSAVE_MS = 400

/** 等 composer ref / 编辑器挂载后再读写内容（对应 Vue 的两次 nextTick） */
function afterComposerMounted(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve()
  return new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
  })
}

/**
 * 会话输入框草稿：切换会话 / 窄屏进出详情时按会话存取 HTML，并在编辑时防抖落 Dexie。
 * 对应 vue `useChatConversationComposerDraft`。
 *
 * React 差异：Vue 用 `watch(..., { flush: 'sync' })` 在 DOM 更新前抓旧输入框内容，
 * 这里改为订阅编辑器 `input` 事件维护快照（`composerHtmlSnapshotRef`），离开会话时用快照，
 * 避免 activeId 已是新会话却把内容写到新会话。
 */
export function useChatConversationComposerDraft(
  options: UseChatConversationComposerDraftOptions,
): UseChatConversationComposerDraftResult {
  const optionsRef = useRef(options)
  optionsRef.current = options

  const activeIdRef = useRef(options.activeId)
  activeIdRef.current = options.activeId
  const isBelowMdRef = useRef(options.isBelowMd)
  isBelowMdRef.current = options.isBelowMd
  const mobileChatStackRef = useRef(options.mobileChatStack)
  mobileChatStackRef.current = options.mobileChatStack

  const composerHtmlSnapshotRef = useRef('')
  const autosaveConversationIdRef = useRef<string | null>(null)
  const detachEditorListenerRef = useRef<(() => void) | null>(null)
  const runAutosaveRef = useRef<() => void>(() => {})
  const debouncedSaveRef = useRef<DebouncedWithCancel<() => void> | null>(null)

  function normalizeConversationId(conversationId: string | null | undefined): string {
    return normalizeImConversationId(conversationId)
  }

  function activeConversationIdNormalized(): string {
    return normalizeConversationId(activeIdRef.current)
  }

  function getActiveComposer(): CwChatMessageComposerHandle | null {
    return isBelowMdRef.current
      ? optionsRef.current.getMobileComposer()
      : optionsRef.current.getDesktopComposer()
  }

  if (!debouncedSaveRef.current) {
    const timers =
      typeof window === 'undefined'
        ? globalThis
        : { setTimeout: window.setTimeout.bind(window), clearTimeout: window.clearTimeout.bind(window) }
    debouncedSaveRef.current = debounceWithCancel(
      () => runAutosaveRef.current(),
      COMPOSER_DRAFT_AUTOSAVE_MS,
      timers,
    )
  }

  function cancelDebouncedSave(): void {
    debouncedSaveRef.current?.cancel()
  }

  function detachComposerAutosave(): void {
    cancelDebouncedSave()
    detachEditorListenerRef.current?.()
    detachEditorListenerRef.current = null
    autosaveConversationIdRef.current = null
  }

  function attachComposerAutosave(conversationId: string): void {
    detachComposerAutosave()
    const cid = normalizeConversationId(conversationId)
    if (!cid) return
    const composer = getActiveComposer()
    const dom = composer?.getMessageInputRef()?.getEditor?.()?.dom
    if (!dom) return
    autosaveConversationIdRef.current = cid
    composerHtmlSnapshotRef.current = readComposerDraftHtml(composer)
    const handler = () => {
      if (activeConversationIdNormalized() !== cid) return
      composerHtmlSnapshotRef.current = readComposerDraftHtml(getActiveComposer())
      debouncedSaveRef.current?.()
    }
    dom.addEventListener('input', handler)
    detachEditorListenerRef.current = () => dom.removeEventListener('input', handler)
  }

  async function loadComposerDraftsFromDexie(): Promise<void> {
    const uid = getAuthSub()
    const db = await getAdminImDb(uid)
    if (!db) {
      optionsRef.current.setComposerDraftByConversation(new Map())
      return
    }
    try {
      optionsRef.current.setComposerDraftByConversation(
        await imDbMapComposerDraftHtmlByConversation(db),
      )
    } catch (e) {
      console.warn('[ChatView] loadComposerDraftsFromDexie', e)
    }
  }

  async function persistComposerDraft(conversationId: string, html: string): Promise<void> {
    const cid = normalizeConversationId(conversationId)
    if (!cid) return
    const trimmed = html.trim()
    const has = composerDraftHasContent(trimmed)
    const next = new Map(optionsRef.current.getComposerDraftByConversation())
    if (has) next.set(cid, trimmed)
    else next.delete(cid)
    optionsRef.current.setComposerDraftByConversation(next)

    const db = await getAdminImDb(getAuthSub())
    if (!db) return
    try {
      await imDbUpsertConversationComposerDraft(db, cid, has ? trimmed : null)
    } catch (e) {
      console.warn('[ChatView] persistComposerDraft', e)
    }
  }

  async function saveComposerDraftForConversation(conversationId: string): Promise<void> {
    const cid = normalizeConversationId(conversationId)
    if (!cid) return
    await persistComposerDraft(cid, readComposerDraftHtml(getActiveComposer()))
  }

  runAutosaveRef.current = () => {
    const cid = autosaveConversationIdRef.current
    if (!cid || cid !== activeConversationIdNormalized()) return
    void saveComposerDraftForConversation(cid).then(() =>
      optionsRef.current.refreshConversationsFromDexie?.(),
    )
  }

  /**
   * 离开会话时抓取草稿：有编辑器快照则用快照；composer 在则读编辑器；
   * 窄屏在列表页 composer 已卸载，回退内存/Dexie 已存草稿，避免用空串覆盖。
   */
  function captureComposerDraftHtmlForLeave(conversationId: string): string {
    const cid = normalizeConversationId(conversationId)
    if (!cid) return ''
    if (autosaveConversationIdRef.current === cid) return composerHtmlSnapshotRef.current
    const composer = getActiveComposer()
    if (composer) return readComposerDraftHtml(composer)
    return optionsRef.current.getComposerDraftByConversation().get(cid) ?? ''
  }

  async function restoreComposerDraft(conversationId: string): Promise<void> {
    await afterComposerMounted()
    const cid = normalizeConversationId(conversationId)
    if (!cid || activeConversationIdNormalized() !== cid) return
    const html = optionsRef.current.getComposerDraftByConversation().get(cid) ?? ''
    writeComposerDraftHtml(getActiveComposer(), html)
    composerHtmlSnapshotRef.current = html
    attachComposerAutosave(cid)
  }

  async function finishConversationSwitch(cap: {
    oldId: string
    html: string
    newId: string
  }): Promise<void> {
    if (cap.oldId) {
      await persistComposerDraft(cap.oldId, cap.html)
      await optionsRef.current.refreshConversationsFromDexie?.()
    }
    await afterComposerMounted()
    const current = activeConversationIdNormalized()
    if (cap.newId && current === cap.newId) {
      await restoreComposerDraft(cap.newId)
    } else if (!cap.newId) {
      writeComposerDraftHtml(getActiveComposer(), '')
      composerHtmlSnapshotRef.current = ''
    }
  }

  function flushActiveComposerDraftSync(): void {
    cancelDebouncedSave()
    const cid = activeConversationIdNormalized()
    if (!cid) return
    void saveComposerDraftForConversation(cid)
  }

  // activeId 切换：先抓旧会话草稿（快照）→ 清空输入框 → 落库并恢复新会话草稿
  const prevActiveIdRef = useRef(normalizeConversationId(options.activeId))
  useEffect(() => {
    const newId = normalizeConversationId(options.activeId)
    const oldId = prevActiveIdRef.current
    if (newId === oldId) return
    prevActiveIdRef.current = newId
    cancelDebouncedSave()
    const cap = {
      oldId,
      html: captureComposerDraftHtmlForLeave(oldId),
      newId,
    }
    detachComposerAutosave()
    writeComposerDraftHtml(getActiveComposer(), '')
    composerHtmlSnapshotRef.current = ''
    void finishConversationSwitch(cap)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [options.activeId])

  // 输入框挂载 / 窄屏宽屏切换后恢复当前会话草稿
  useEffect(() => {
    const cid = activeConversationIdNormalized()
    if (cid) void restoreComposerDraft(cid)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [options.activeId, options.isBelowMd])

  /** 窄屏列表 / 详情切换：离开详情同步存草稿，进入详情挂载后恢复 */
  const prevMobileChatStackRef = useRef(options.mobileChatStack)
  useEffect(() => {
    const prev = prevMobileChatStackRef.current
    const next = options.mobileChatStack
    prevMobileChatStackRef.current = next
    if (!isBelowMdRef.current || !next) return
    if (prev === next) return
    if (prev === 'detail' && next === 'list') {
      cancelDebouncedSave()
      const cid = activeConversationIdNormalized()
      if (!cid) return
      void persistComposerDraft(cid, readComposerDraftHtml(getActiveComposer())).then(() =>
        optionsRef.current.refreshConversationsFromDexie?.(),
      )
      detachComposerAutosave()
      return
    }
    if (next === 'detail') {
      const cid = activeConversationIdNormalized()
      if (cid) void restoreComposerDraft(cid)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [options.mobileChatStack, options.isBelowMd])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const onPageHide = () => flushActiveComposerDraftSync()
    window.addEventListener('pagehide', onPageHide)
    return () => {
      window.removeEventListener('pagehide', onPageHide)
      detachComposerAutosave()
      flushActiveComposerDraftSync()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const saveActiveComposerDraft = useCallback(() => {
    return saveComposerDraftForConversation(activeConversationIdNormalized())
  }, [])

  const clearComposerDraft = useCallback(async (conversationId: string) => {
    const cid = normalizeConversationId(conversationId)
    if (!cid) return
    await persistComposerDraft(cid, '')
    if (activeConversationIdNormalized() === cid) {
      writeComposerDraftHtml(getActiveComposer(), '')
      composerHtmlSnapshotRef.current = ''
    }
    await optionsRef.current.refreshConversationsFromDexie?.()
  }, [])

  return {
    loadComposerDraftsFromDexie: useCallback(() => loadComposerDraftsFromDexie(), []),
    saveActiveComposerDraft,
    clearComposerDraft,
  }
}