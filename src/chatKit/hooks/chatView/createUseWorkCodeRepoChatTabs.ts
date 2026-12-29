import { useMemo, useRef, useState } from 'react'
import type { ChatConversation, ChatMessage } from '@zengchaowu/shared/types/im-chat'
import type { WorkCodeRepo, WorkCodeRepoConversation } from '@zengchaowu/shared/types/work-code-repo'
import type {
  ImConversation,
  ImConversationMemberProfile,
  ImMessage,
} from '@zengchaowu/shared/functions/chat/api/im'
import { asImApiConversation, asImApiMessages } from '@zengchaowu/shared/functions/im/imApiBridge'
import { imToChatConversation } from '@zengchaowu/shared/functions/im/imConversationToChatViewUi'
import { imRowsToChatMessages } from '@zengchaowu/shared/functions/im/imMessageToChatMessage'
import { IM_MESSAGE_VIEW_PAGE_DEFAULT } from '@zengchaowu/shared/functions/im/imMessageViewPagination'
import { isCodeWorkspaceDraftChatTabId } from '@zengchaowu/shared/functions/codeWorkspace/draftChatTab'
import { newBrowserCodeWorkspaceDraftChatTabId } from '@zengchaowu/shared/functions/browser/newBrowserCodeWorkspaceDraftChatTabId'
import {
  resolveChatTabClosePlan,
  type ChatTabClosePlan,
} from '@zengchaowu/shared/functions/im/chatTabs/resolveChatTabClosePlan'
import type { useImApi } from '@zengchaowu/shared/functions/chat/api/im'
import { mergeMachinePresenceIntoProject } from '../../lib/desktopMachinePresence'
import { showApiError } from '../../../utils/appMessage'
import { useCommonChatKitText } from '../../../i18n/domains/commonChatKit'

/** 单个 Tab 的本地快照：切回 Tab 时无需重新拉接口 */
export interface WorkCodeRepoChatTabCache {
  messages: ChatMessage[]
  conversation: ImConversation | null
  memberProfiles: ImConversationMemberProfile[]
}

/** 会话 Tab 域需要的 imApi 能力 */
export type WorkCodeRepoChatTabsImApi = Pick<
  ReturnType<typeof useImApi>,
  | 'markConversationMessagesRead'
  | 'getConversation'
  | 'getConversationMemberProfiles'
  | 'getMessages'
  | 'setProjectActiveConversation'
  | 'createProjectConversation'
  | 'listProjectConversations'
>

/** 站点会话管理面板的入参：Tab 域把内部 state 与动作交给站点实现 */
export interface WorkCodeRepoChatTabsConversationManageContext {
  project: WorkCodeRepo | null
  setProject: (next: WorkCodeRepo) => void
  me: string | null
  activeChatTabId: string | null
  setActiveChatTabId: (id: string | null) => void
  openChatTabIds: string[]
  setOpenChatTabIds: (ids: string[]) => void
  projectConversations: WorkCodeRepoConversation[]
  chatMessages: ChatMessage[]
  imConversation: ImConversation | null
  memberProfiles: ImConversationMemberProfile[]
  chatTabCache: Map<string, WorkCodeRepoChatTabCache>
  chatHeaderTitle: string
  loadMembersAndMessages: () => Promise<void>
  selectChatTab: (conversationId: string) => Promise<void>
  onPrefsChanged: () => void
}

export interface WorkCodeRepoChatTabsDeps {
  /** 站点实现「会话管理」面板；标题与 Tab 状态由本域提供 */
  useConversationManage: (
    ctx: WorkCodeRepoChatTabsConversationManageContext,
  ) => { handleOpenConversationManage: () => void }
}

export interface UseWorkCodeRepoChatTabsOptions {
  projectId: string
  project: WorkCodeRepo | null
  /** 对应 Vue `project.value = ...` */
  setProject: (next: WorkCodeRepo) => void
  imApi: WorkCodeRepoChatTabsImApi
  me: string | null
  /** 会话管理面板里改了偏好后，刷新本地会话偏好 */
  onPrefsChanged: () => void
}

function buildSenderProfileMap(
  profiles: readonly ImConversationMemberProfile[],
): Map<string, { name: string; avatar?: string }> {
  const m = new Map<string, { name: string; avatar?: string }>()
  for (const p of profiles) {
    m.set(p.id, { name: p.name, ...(p.avatar ? { avatar: p.avatar } : {}) })
  }
  return m
}

/**
 * 项目工作区的会话 Tab 域：会话列表 / 打开的 Tab / Tab 缓存 / 消息与成员载入 / 会话管理。
 * 对应 Vue `createUseWorkCodeRepoChatTabs`；站点差异（会话管理面板实现）由工厂 `deps` 注入。
 * Vue 的 Ref 改为 state + setter，异步流程内通过 liveRef 读取最新值。
 */
export function createUseWorkCodeRepoChatTabs(deps: WorkCodeRepoChatTabsDeps) {
  return function useWorkCodeRepoChatTabs(options: UseWorkCodeRepoChatTabsOptions) {
    const t = useCommonChatKitText()

    const optionsRef = useRef(options)
    optionsRef.current = options

    const [chatLoading, setChatLoading] = useState(false)
    const [chatMessages, setChatMessages] = useState<ChatMessage[]>([])
    const [collapsedPeerMessageIds, setCollapsedPeerMessageIds] = useState<Set<string>>(
      () => new Set(),
    )
    const [memberProfiles, setMemberProfiles] = useState<ImConversationMemberProfile[]>([])
    const [imConversation, setImConversation] = useState<ImConversation | null>(null)

    const [projectConversations, setProjectConversations] = useState<WorkCodeRepoConversation[]>([])
    const [openChatTabIds, setOpenChatTabIds] = useState<string[]>([])
    const [activeChatTabId, setActiveChatTabId] = useState<string | null>(null)
    const chatTabCache = useRef(new Map<string, WorkCodeRepoChatTabCache>())

    /** 异步流程 / 事件回调读取最新状态 */
    const liveRef = useRef({
      activeChatTabId,
      openChatTabIds,
      chatMessages,
      imConversation,
      memberProfiles,
    })
    liveRef.current = {
      activeChatTabId,
      openChatTabIds,
      chatMessages,
      imConversation,
      memberProfiles,
    }

    const conversationId = activeChatTabId

    const senderProfileMap = useMemo(() => buildSenderProfileMap(memberProfiles), [memberProfiles])

    /** 等价 Vue `watch(imConversation, ..., { immediate: true })` */
    const conversationsList = useMemo<ChatConversation[]>(
      () =>
        imConversation
          ? [imToChatConversation(asImApiConversation(imConversation), options.me)]
          : [],
      [imConversation, options.me],
    )
    const currentConversation = conversationsList[0] ?? null

    async function imRowsToChatMessagesWithProfiles(
      rows: ImMessage[],
      uid: string | null,
    ): Promise<ChatMessage[]> {
      return imRowsToChatMessages(
        asImApiMessages(rows),
        uid,
        buildSenderProfileMap(liveRef.current.memberProfiles),
      )
    }

    const chatHeaderTitle = useMemo(() => {
      const convName = imConversation?.name?.trim()
      if (convName) return convName
      return options.project?.name?.trim() || t('commonChatKit.projectChatTabs.headerFallbackTitle')
    }, [imConversation, options.project, t])

    async function loadMembersAndMessagesFor(cidArg?: string | null): Promise<void> {
      const current = optionsRef.current
      const p = current.project
      const cid = (cidArg ?? liveRef.current.activeChatTabId)?.trim()
      if (!p || !cid || isCodeWorkspaceDraftChatTabId(cid)) return
      setChatLoading(true)
      try {
        await current.imApi.markConversationMessagesRead(cid).catch((e) => {
          console.warn('[ChatView] markConversationMessagesRead', e)
        })
        const [conv, profiles, list] = await Promise.all([
          current.imApi.getConversation(cid).catch(() => null),
          current.imApi.getConversationMemberProfiles(cid),
          current.imApi.getMessages(cid, {
            limit: IM_MESSAGE_VIEW_PAGE_DEFAULT,
            order: 'desc',
          }),
        ])
        const mapped = imRowsToChatMessages(
          asImApiMessages(list.items),
          current.me,
          buildSenderProfileMap(profiles),
        )
        setImConversation(conv)
        setMemberProfiles(profiles)
        setChatMessages(mapped)
        chatTabCache.current.set(cid, {
          messages: [...mapped],
          conversation: conv,
          memberProfiles: profiles,
        })
      } catch (e) {
        showApiError(e, 'error')
      } finally {
        setChatLoading(false)
      }
    }

    const loadMembersAndMessages = () => loadMembersAndMessagesFor()

    function snapshotActiveTabToCache() {
      const live = liveRef.current
      const cid = live.activeChatTabId?.trim()
      if (!cid || isCodeWorkspaceDraftChatTabId(cid)) return
      chatTabCache.current.set(cid, {
        messages: [...live.chatMessages],
        conversation: live.imConversation,
        memberProfiles: live.memberProfiles,
      })
    }

    function clearChatTabCache() {
      chatTabCache.current.clear()
    }

    function applyProjectWithMachinePresence(next: WorkCodeRepo) {
      const current = optionsRef.current
      const prevProject = current.project
      const prevBindings = prevProject?.machineBindings
      const merged = mergeMachinePresenceIntoProject(next)
      if (
        (!merged.machineBindings || merged.machineBindings.length === 0) &&
        prevBindings?.length
      ) {
        merged.machineBindings = prevBindings
        merged.viewerMachineId = merged.viewerMachineId ?? prevProject?.viewerMachineId ?? null
      }
      current.setProject(merged)
    }

    async function selectChatTab(conversationIdArg: string) {
      const cid = conversationIdArg.trim()
      if (!cid) return
      const live = liveRef.current
      if (cid === live.activeChatTabId) {
        if (!live.openChatTabIds.includes(cid)) {
          setOpenChatTabIds([...live.openChatTabIds, cid])
        }
        return
      }
      snapshotActiveTabToCache()
      if (!live.openChatTabIds.includes(cid)) {
        setOpenChatTabIds([...live.openChatTabIds, cid])
      }
      setActiveChatTabId(cid)
      if (isCodeWorkspaceDraftChatTabId(cid)) {
        setChatMessages([])
        setImConversation(null)
        setMemberProfiles([])
        return
      }
      const cached = chatTabCache.current.get(cid)
      if (cached) {
        setChatMessages(cached.messages)
        setImConversation(cached.conversation)
        setMemberProfiles(cached.memberProfiles)
      } else {
        setChatMessages([])
        await loadMembersAndMessagesFor(cid)
      }
      void optionsRef.current.imApi
        .setProjectActiveConversation(optionsRef.current.projectId, cid)
        .then((updated) => {
          applyProjectWithMachinePresence(updated)
        })
        .catch(() => {})
    }

    /**
     * 新建对话：仅打开本地草稿 Tab（不打 API）。
     * 真正创建会话推迟到发送第一条消息时。
     */
    function createChatTab() {
      const current = optionsRef.current
      if (!current.projectId) return
      snapshotActiveTabToCache()
      const live = liveRef.current
      // 已有空草稿则切过去，避免堆积
      const existingDraft = live.openChatTabIds.find((id) => isCodeWorkspaceDraftChatTabId(id))
      if (existingDraft) {
        setActiveChatTabId(existingDraft)
        setChatMessages([])
        setImConversation(null)
        setMemberProfiles([])
        return
      }
      const draftId = newBrowserCodeWorkspaceDraftChatTabId()
      setOpenChatTabIds([...live.openChatTabIds, draftId])
      setActiveChatTabId(draftId)
      setChatMessages([])
      setImConversation(null)
      setMemberProfiles([])
    }

    /** 草稿 Tab 物化（POST 创建真实会话）进行中，避免连点重复创建 */
    const materializeDraftPromiseRef = useRef<Promise<string | null> | null>(null)

    /** 若当前为草稿 Tab，则创建远端会话并替换 Tab id；否则返回现有会话 id。 */
    async function materializeDraftChatTabIfNeeded(): Promise<string | null> {
      const draftId = liveRef.current.activeChatTabId?.trim() || ''
      if (!draftId) return null
      if (!isCodeWorkspaceDraftChatTabId(draftId)) return draftId
      if (materializeDraftPromiseRef.current) return materializeDraftPromiseRef.current

      const task = (async (): Promise<string | null> => {
        const id = optionsRef.current.projectId
        if (!id) return null
        try {
          const res = await optionsRef.current.imApi.createProjectConversation(id)
          const realId = String(res.conversation.conversationId ?? '').trim()
          if (!realId) return null

          applyProjectWithMachinePresence(res.project)

          setOpenChatTabIds((prev) => prev.map((x) => (x === draftId ? realId : x)))
          setActiveChatTabId(realId)
          setChatMessages([])
          setImConversation(null)

          void optionsRef.current.imApi.listProjectConversations(id).then((list) => {
            setProjectConversations(list)
          })
          // 不立刻拉历史消息，避免冲掉首条乐观气泡；入房由 activeChatTabId 变化后的宿主流程完成
          void optionsRef.current.imApi.getConversation(realId).then((conv) => {
            if (liveRef.current.activeChatTabId === realId) {
              setImConversation(conv)
            }
          })
          void optionsRef.current.imApi.getConversationMemberProfiles(realId).then((profiles) => {
            if (liveRef.current.activeChatTabId === realId) {
              setMemberProfiles(profiles)
            }
          })
          return realId
        } catch (e) {
          showApiError(e, 'error')
          return null
        }
      })().finally(() => {
        materializeDraftPromiseRef.current = null
      })

      materializeDraftPromiseRef.current = task
      return task
    }

    function applyChatTabClosePlan(plan: ChatTabClosePlan) {
      for (const id of plan.removedTabIds) chatTabCache.current.delete(id)
      setOpenChatTabIds(plan.nextTabIds)
    }

    async function closeChatTab(conversationIdArg: string) {
      const live = liveRef.current
      const plan = resolveChatTabClosePlan({
        tabIds: live.openChatTabIds,
        activeTabId: live.activeChatTabId,
        targetTabId: conversationIdArg,
        mode: 'tab',
      })
      if (plan.removedTabIds.length === 0) return
      applyChatTabClosePlan(plan)
      if (plan.clearActive) {
        setActiveChatTabId(null)
        setChatMessages([])
        setImConversation(null)
        return
      }
      if (plan.nextActiveTabId && plan.nextActiveTabId !== live.activeChatTabId) {
        await selectChatTab(plan.nextActiveTabId)
      }
    }

    async function closeOtherChatTabs(conversationIdArg: string) {
      const live = liveRef.current
      const plan = resolveChatTabClosePlan({
        tabIds: live.openChatTabIds,
        activeTabId: live.activeChatTabId,
        targetTabId: conversationIdArg,
        mode: 'others',
      })
      if (plan.removedTabIds.length === 0) return
      applyChatTabClosePlan(plan)
      if (plan.nextTabIds[0]) await selectChatTab(plan.nextTabIds[0])
    }

    async function closeChatTabsToTheRight(conversationIdArg: string) {
      const live = liveRef.current
      const plan = resolveChatTabClosePlan({
        tabIds: live.openChatTabIds,
        activeTabId: live.activeChatTabId,
        targetTabId: conversationIdArg,
        mode: 'right',
      })
      if (plan.removedTabIds.length === 0) return
      applyChatTabClosePlan(plan)
      if (plan.nextActiveTabId && plan.nextActiveTabId !== live.activeChatTabId) {
        await selectChatTab(plan.nextActiveTabId)
      }
    }

    async function closeAllChatTabs() {
      const live = liveRef.current
      const plan = resolveChatTabClosePlan({
        tabIds: live.openChatTabIds,
        activeTabId: live.activeChatTabId,
        targetTabId: '',
        mode: 'all',
      })
      applyChatTabClosePlan(plan)
      setActiveChatTabId(null)
      setChatMessages([])
      setImConversation(null)
    }

    async function refreshProjectConversations() {
      const id = optionsRef.current.projectId
      if (!id) return
      setProjectConversations(await optionsRef.current.imApi.listProjectConversations(id))
    }

    /** 草稿 Tab 显示「新对话」，其余取会话标题，缺失时兜底 */
    function chatTabTitle(conversationIdArg: string): string {
      if (isCodeWorkspaceDraftChatTabId(conversationIdArg)) {
        return t('commonChatKit.session.newChat')
      }
      const hit = projectConversations.find((c) => c.conversationId === conversationIdArg)
      return hit?.title?.trim() || t('commonChatKit.projectChatTabs.tabFallbackTitle')
    }

    const { handleOpenConversationManage } = deps.useConversationManage({
      project: options.project,
      setProject: (next) => optionsRef.current.setProject(next),
      me: options.me,
      activeChatTabId,
      setActiveChatTabId,
      openChatTabIds,
      setOpenChatTabIds,
      projectConversations,
      chatMessages,
      imConversation,
      memberProfiles,
      chatTabCache: chatTabCache.current,
      chatHeaderTitle,
      loadMembersAndMessages,
      selectChatTab,
      onPrefsChanged: () => optionsRef.current.onPrefsChanged(),
    })

    function togglePeerMessageCollapsed(m: ChatMessage) {
      setCollapsedPeerMessageIds((prev) => {
        const next = new Set(prev)
        if (next.has(m.id)) {
          next.delete(m.id)
        } else {
          next.add(m.id)
        }
        return next
      })
    }

    function isPeerMessageCollapsed(messageId: string) {
      return collapsedPeerMessageIds.has(messageId)
    }

    return {
      chatLoading,
      chatMessages,
      setChatMessages,
      collapsedPeerMessageIds,
      memberProfiles,
      setMemberProfiles,
      imConversation,
      setImConversation,
      conversationId,
      senderProfileMap,
      conversationsList,
      currentConversation,
      chatHeaderTitle,
      projectConversations,
      setProjectConversations,
      openChatTabIds,
      setOpenChatTabIds,
      activeChatTabId,
      setActiveChatTabId,
      imRowsToChatMessagesWithProfiles,
      loadMembersAndMessages,
      snapshotActiveTabToCache,
      clearChatTabCache,
      selectChatTab,
      createChatTab,
      materializeDraftChatTabIfNeeded,
      closeChatTab,
      closeOtherChatTabs,
      closeChatTabsToTheRight,
      closeAllChatTabs,
      refreshProjectConversations,
      chatTabTitle,
      handleOpenConversationManage,
      togglePeerMessageCollapsed,
      isPeerMessageCollapsed,
    }
  }
}