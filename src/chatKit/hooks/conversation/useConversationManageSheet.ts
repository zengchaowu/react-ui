import { useEffect, useMemo, useRef, useState } from 'react'
import { imConversationAdminIds } from '@zengchaowu/shared/functions/im/imConversationAdminIds'
import { imMessageShortId } from '@zengchaowu/shared/functions/im/imMessageDisplayMap'
import { normalizeConversationMemberIds } from '@zengchaowu/shared/functions/im/imConversationRowFields'
import type { ImApiConversation } from '@zengchaowu/shared/types/im-api'
import type { ImProject } from '@zengchaowu/shared/types/im-code-project'
import type { ImConversationMemberProfile } from '@zengchaowu/shared/types/chat/imConversationMemberProfile'
import { validateImPeerInput } from '@zengchaowu/shared/functions/im/validateImPeerInput'
import { showConfirmDialog } from '../../../components/CwConfirmDialog'
import { showApiError, showMessage } from '../../../utils/appMessage'

/** 与 props / 回调解耦，避免每次渲染生成新对象 */
export interface ConversationManageSheetCallbacks {
  notifyUpdated: () => void
  notifyMessagesCleared: (conversationId: string) => void
  /** 退出或删除后：本机不再持有该会话 */
  notifyConversationGone: (conversationId: string) => void
  requestClose: () => void
  /** 置顶 / 免打扰变更后刷新会话列表 */
  notifyPrefsChanged?: () => void
}

/** 会话管理所需的 IM API 子集（app 侧 `apis/im` 注入） */
export interface ConversationManageImApi {
  getConversation: (conversationId: string) => Promise<ImApiConversation>
  getConversationMemberProfiles: (
    conversationId: string,
  ) => Promise<ImConversationMemberProfile[]>
  getProjectByConversation: (conversationId: string) => Promise<ImProject | null>
  updateConversationDisplay: (
    conversationId: string,
    body: { name?: string; avatar?: string; announcement?: string },
  ) => Promise<unknown>
  addConversationMembers: (
    conversationId: string,
    memberIds: string[],
  ) => Promise<unknown>
  removeConversationMembers: (
    conversationId: string,
    memberIds: string[],
  ) => Promise<unknown>
  leaveConversation: (conversationId: string) => Promise<unknown>
  clearAllConversationMessages: (conversationId: string) => Promise<unknown>
  deleteConversation: (conversationId: string) => Promise<unknown>
  updateProject: (
    projectId: string,
    body: { leadUserId: string | null },
  ) => Promise<ImProject>
}

/** 会话资料本地缓存行（adminImDexie user_profiles 的最小结构） */
export interface ConversationManageUserProfileRow {
  display_name?: string | null
  avatar_url?: string | null
}

/** 会话偏好本地缓存行（adminImDexie conversation_prefs 的最小结构） */
export interface ConversationManagePrefRow {
  pinned: boolean
  muted: boolean
  chatBackground: string
}

/**
 * app 侧 Dexie（adminImDexie）动作注入。
 * 两 app 的 adminImDexie 目录已分叉、待 Wave 3 收敛，db 句柄类型暂用 `unknown`。
 */
export interface ConversationManageDexieDeps {
  getAdminImDb: (uid: string | null) => Promise<unknown>
  imDbGetConversation: (
    db: unknown,
    conversationId: string,
  ) => Promise<ImApiConversation | null | undefined>
  imDbGetConversationPref: (
    db: unknown,
    conversationId: string,
  ) => Promise<ConversationManagePrefRow>
  imDbGetUserProfilesBulk: (
    db: unknown,
    userIds: string[],
  ) => Promise<ReadonlyMap<string, ConversationManageUserProfileRow | undefined>>
  imDbUpsertConversationPref: (
    db: unknown,
    conversationId: string,
    patch: { pinned?: boolean; muted?: boolean; chatBackground?: string | null },
  ) => Promise<unknown>
  imDbUpsertConversations: (
    db: unknown,
    conversations: ImApiConversation[],
  ) => Promise<unknown>
  imDbUpsertProfilesFromMemberProfileRows: (
    db: unknown,
    rows: ImConversationMemberProfile[],
  ) => Promise<unknown>
}

/** 会话管理的 app 侧依赖注入（apis / jwt / dexie 均带平台分叉） */
export interface ConversationManageSheetDeps {
  imApi: ConversationManageImApi
  getCurrentUserId: () => string | null
  dexie: ConversationManageDexieDeps
}

/** `BsConversationManageSheet` 的最小 props（panes 在此基础上扩展布局字段） */
export interface ConversationManageSheetProps {
  conversationId: string
  title: string
  myUserId: string | null
}

/**
 * 会话管理数据与危险操作（对应 Vue `useConversationManageSheet`）。
 *
 * Vue 侧返回 ref，React 侧直接返回原始值；`setNameEdit` / `setChatBackground` /
 * `setConversation` 用于补足 Vue 里 `xxx.value = ...` 的写回。
 */
export function useConversationManageSheet(
  props: ConversationManageSheetProps,
  callbacks: ConversationManageSheetCallbacks,
  deps: ConversationManageSheetDeps,
) {
  const [loading, setLoading] = useState(false)
  const [conversation, setConversation] = useState<ImApiConversation | null>(null)
  const [members, setMembers] = useState<ImConversationMemberProfile[]>([])
  const [nameEdit, setNameEdit] = useState('')
  const [clearingMessages, setClearingMessages] = useState(false)
  const [linkedProject, setLinkedProject] = useState<ImProject | null>(null)
  const [pinned, setPinned] = useState(false)
  const [muted, setMuted] = useState(false)
  const [chatBackground, setChatBackground] = useState('default')

  // 异步流程里读取最新值（Vue 侧 ref 天然实时，React 需要镜像）
  const conversationRef = useRef<ImApiConversation | null>(conversation)
  conversationRef.current = conversation
  const membersRef = useRef<ImConversationMemberProfile[]>(members)
  membersRef.current = members
  const linkedProjectRef = useRef<ImProject | null>(linkedProject)
  linkedProjectRef.current = linkedProject
  const propsRef = useRef<ConversationManageSheetProps>(props)
  propsRef.current = props
  const callbacksRef = useRef<ConversationManageSheetCallbacks>(callbacks)
  callbacksRef.current = callbacks
  const depsRef = useRef<ConversationManageSheetDeps>(deps)
  depsRef.current = deps

  const memberCount = useMemo(() => {
    if (conversation) {
      return normalizeConversationMemberIds(conversation.members).length
    }
    return members.length
  }, [conversation, members])

  const isMultiPartyConversation = memberCount > 2

  const adminIdSet = useMemo(() => new Set(imConversationAdminIds(conversation)), [conversation])

  const showLinkedProjectLocalPath = useMemo(() => {
    const p = linkedProject
    return !!(
      p?.machineBindings?.length &&
      props.myUserId &&
      p.ownerId === props.myUserId
    )
  }, [linkedProject, props.myUserId])

  const isAdmin = useMemo(
    () => !!props.myUserId && adminIdSet.has(props.myUserId),
    [adminIdSet, props.myUserId],
  )

  const canEditConversationName = isAdmin

  const linkedCodeOwnerDisplay = useMemo(() => {
    const ownerId = linkedProject?.ownerId?.trim()
    if (!ownerId) return '—'
    const fromApi = linkedProject?.ownerName?.trim()
    if (fromApi && fromApi !== ownerId) return fromApi
    const fromMember = members.find((m) => m.id === ownerId)?.name?.trim()
    if (fromMember && fromMember !== ownerId) return fromMember
    return '—'
  }, [linkedProject, members])

  const linkedCodeLeadDisplay = useMemo(() => {
    const leadId = linkedProject?.leadUserId?.trim()
    if (!leadId) return '未设置'
    const fromApi = linkedProject?.leadName?.trim()
    if (fromApi && fromApi !== leadId) return fromApi
    const fromMember = members.find((m) => m.id === leadId)?.name?.trim()
    if (fromMember && fromMember !== leadId) return fromMember
    return leadId
  }, [linkedProject, members])

  const canEditProjectLead = useMemo(() => {
    if (!linkedProject?.id || !props.myUserId) return false
    if (linkedProject.ownerId === props.myUserId) return true
    return isAdmin
  }, [linkedProject, isAdmin, props.myUserId])

  function handleClose() {
    callbacksRef.current.requestClose()
  }

  function confirmDanger(opts: { title: string; message: string; confirmText: string }) {
    return showConfirmDialog({
      ...opts,
      showTitleInHeader: false,
      showTitleInContent: true,
      cancelText: '取消',
      confirmType: 'danger',
    })
  }

  async function buildMembersFromDexie(
    db: unknown,
    conv: ImApiConversation,
  ): Promise<ImConversationMemberProfile[]> {
    const memberIds = normalizeConversationMemberIds(conv.members)
    if (memberIds.length === 0) return []
    const profiles = await depsRef.current.dexie.imDbGetUserProfilesBulk(db, memberIds)
    return memberIds.map((id) => {
      const p = profiles.get(id)
      const name = p?.display_name?.trim() || imMessageShortId(id)
      const avatar = p?.avatar_url?.trim()
      return { id, name, ...(avatar ? { avatar } : {}) }
    })
  }

  async function applyConversationPrefsFromDexie(cid: string) {
    try {
      const db = await depsRef.current.dexie.getAdminImDb(
        depsRef.current.getCurrentUserId(),
      )
      if (db) {
        const pref = await depsRef.current.dexie.imDbGetConversationPref(db, cid)
        setPinned(pref.pinned)
        setMuted(pref.muted)
        setChatBackground(pref.chatBackground)
      } else {
        setPinned(false)
        setMuted(false)
        setChatBackground('default')
      }
    } catch {
      setPinned(false)
      setMuted(false)
      setChatBackground('default')
    }
  }

  /** 先从 Dexie 展示（会话列表 / 成员资料 / 置顶免打扰已本地缓存） */
  async function hydrateFromLocal(): Promise<boolean> {
    const cid = propsRef.current.conversationId.trim()
    if (!cid) return false
    const db = await depsRef.current.dexie.getAdminImDb(
      depsRef.current.getCurrentUserId(),
    )
    if (!db) return false
    try {
      const conv = await depsRef.current.dexie.imDbGetConversation(db, cid)
      if (!conv) return false
      setConversation(conv)
      setNameEdit(conv.name?.trim() || propsRef.current.title.trim() || '会话')
      setMembers(await buildMembersFromDexie(db, conv))
      await applyConversationPrefsFromDexie(cid)
      return true
    } catch {
      return false
    }
  }

  async function persistConversationDetailToDexie(
    conv: ImApiConversation,
    memberRows: ImConversationMemberProfile[],
  ) {
    const db = await depsRef.current.dexie.getAdminImDb(
      depsRef.current.getCurrentUserId(),
    )
    if (!db) return
    try {
      await depsRef.current.dexie.imDbUpsertConversations(db, [conv])
      if (memberRows.length > 0) {
        await depsRef.current.dexie.imDbUpsertProfilesFromMemberProfileRows(db, memberRows)
      }
    } catch (e) {
      console.warn('[ConversationManage] persistConversationDetailToDexie', e)
    }
  }

  async function refreshFromServer(options?: { showLoading?: boolean }) {
    const cid = propsRef.current.conversationId.trim()
    if (!cid) return
    const showLoading = options?.showLoading ?? conversationRef.current == null
    if (showLoading) setLoading(true)
    try {
      const d = await depsRef.current.imApi.getConversation(cid)

      setConversation(d)
      setNameEdit(d.name?.trim() || propsRef.current.title.trim() || '会话')

      const [memberRows, codeProject] = await Promise.all([
        depsRef.current.imApi
          .getConversationMemberProfiles(cid)
          .catch(() => [] as ImConversationMemberProfile[]),
        depsRef.current.imApi
          .getProjectByConversation(cid)
          .catch(() => null as ImProject | null),
      ])
      setMembers(memberRows)
      setLinkedProject(codeProject)

      await applyConversationPrefsFromDexie(cid)
      await persistConversationDetailToDexie(d, memberRows)
    } catch (e) {
      if (!conversationRef.current) {
        showApiError(e, 'error')
      } else {
        console.warn('[ConversationManage] refreshFromServer', e)
      }
    } finally {
      if (showLoading) setLoading(false)
    }
  }

  // 对应 Vue `onMounted`：先本地水合，再拉服务端
  useEffect(() => {
    let cancelled = false
    void (async () => {
      const hydrated = await hydrateFromLocal()
      if (cancelled) return
      await refreshFromServer({ showLoading: !hydrated })
    })()
    return () => {
      cancelled = true
    }
    // 仅首挂载执行，语义与 Vue onMounted 一致
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function setConversationPinned(value: boolean) {
    const cid = propsRef.current.conversationId.trim()
    if (!cid) return
    const db = await depsRef.current.dexie.getAdminImDb(
      depsRef.current.getCurrentUserId(),
    )
    if (!db) return
    try {
      await depsRef.current.dexie.imDbUpsertConversationPref(db, cid, { pinned: value })
      setPinned(value)
      showMessage(value ? '已置顶' : '已取消置顶', 'success')
      callbacksRef.current.notifyPrefsChanged?.()
      callbacksRef.current.notifyUpdated()
    } catch (e) {
      showApiError(e, 'error')
    }
  }

  async function setConversationMuted(value: boolean) {
    const cid = propsRef.current.conversationId.trim()
    if (!cid) return
    const db = await depsRef.current.dexie.getAdminImDb(
      depsRef.current.getCurrentUserId(),
    )
    if (!db) return
    try {
      await depsRef.current.dexie.imDbUpsertConversationPref(db, cid, { muted: value })
      setMuted(value)
      showMessage(value ? '已开启免打扰' : '已关闭免打扰', 'success')
      callbacksRef.current.notifyPrefsChanged?.()
      callbacksRef.current.notifyUpdated()
    } catch (e) {
      showApiError(e, 'error')
    }
  }

  async function saveConversationName(newName: string): Promise<boolean> {
    if (!canEditConversationName) {
      showMessage('仅会话管理员可修改名称', 'warning')
      return false
    }
    const cid = propsRef.current.conversationId.trim()
    const n = newName.trim()
    if (!cid || !n) {
      showMessage('名称不能为空', 'warning')
      return false
    }
    try {
      await depsRef.current.imApi.updateConversationDisplay(cid, { name: n })
      setNameEdit(n)
      const current = conversationRef.current
      if (current) {
        setConversation({ ...current, name: n })
      }
      showMessage('已保存名称', 'success')
      callbacksRef.current.notifyUpdated()
      return true
    } catch (e) {
      showApiError(e, 'error')
      return false
    }
  }

  async function onAddMembers(userIds: string[]): Promise<boolean> {
    const cid = propsRef.current.conversationId.trim()
    if (!cid) return false

    const existing = new Set(
      membersRef.current.map((m) => m.id.trim()).filter(Boolean),
    )
    const toAdd = userIds
      .map((id) => id.trim())
      .filter((id) => {
        if (!id) return false
        if (propsRef.current.myUserId && id === propsRef.current.myUserId) return false
        if (existing.has(id)) return false
        return true
      })
    const unique = [...new Set(toAdd)]
    if (unique.length === 0) {
      showMessage('所选好友已在会话中', 'warning')
      return false
    }
    try {
      await depsRef.current.imApi.addConversationMembers(cid, unique)
      showMessage(
        unique.length > 1 ? `已添加 ${unique.length} 位成员` : '已添加成员',
        'success',
      )
      await refreshFromServer({ showLoading: false })
      callbacksRef.current.notifyUpdated()
      return true
    } catch (e) {
      showApiError(e, 'error')
      return false
    }
  }

  async function onAddMember(peerInput: string): Promise<boolean> {
    const cid = propsRef.current.conversationId.trim()
    if (!cid) return false

    const parsed = validateImPeerInput(peerInput)
    if (!parsed.ok) {
      showMessage(parsed.message, 'warning')
      return false
    }
    const peer = parsed.value
    if (propsRef.current.myUserId && peer === propsRef.current.myUserId) {
      showMessage('不能添加自己', 'warning')
      return false
    }
    if (membersRef.current.some((m) => m.id === peer)) {
      showMessage('该成员已在会话中', 'warning')
      return false
    }
    try {
      await depsRef.current.imApi.addConversationMembers(cid, [peer])
      showMessage('已添加成员', 'success')
      await refreshFromServer({ showLoading: false })
      callbacksRef.current.notifyUpdated()
      return true
    } catch (e) {
      showApiError(e, 'error')
      return false
    }
  }

  async function onRemoveMember(member: ImConversationMemberProfile) {
    const cid = propsRef.current.conversationId.trim()
    const mid = member.id.trim()
    if (!cid || !mid) return
    if (mid === propsRef.current.myUserId) {
      showMessage('移除自己请使用「退出会话」', 'warning')
      return
    }
    const ok = await confirmDanger({
      title: '移除成员',
      message: `确定将 ${member.name || mid} 移出会话？`,
      confirmText: '移除',
    })
    if (ok !== 'confirm') return
    try {
      await depsRef.current.imApi.removeConversationMembers(cid, [mid])
      showMessage('已移除', 'success')
      await refreshFromServer({ showLoading: false })
      callbacksRef.current.notifyUpdated()
    } catch (e) {
      showApiError(e, 'error')
    }
  }

  async function onLeaveConversation() {
    const cid = propsRef.current.conversationId.trim()
    if (!cid) return
    const ok = await confirmDanger({
      title: '退出会话',
      message: '确定退出该会话？',
      confirmText: '退出',
    })
    if (ok !== 'confirm') return
    try {
      await depsRef.current.imApi.leaveConversation(cid)
      showMessage('已退出会话', 'success')
      handleClose()
      callbacksRef.current.notifyConversationGone(cid)
    } catch (e) {
      showApiError(e, 'error')
    }
  }

  async function onClearAllMessages() {
    const cid = propsRef.current.conversationId.trim()
    if (!cid) return
    const ok = await confirmDanger({
      title: '清空聊天记录',
      message:
        '将删除本会话内全部历史消息，所有成员将无法再查看记录（成员与资料不变）。确定继续？',
      confirmText: '清空',
    })
    if (ok !== 'confirm') return
    setClearingMessages(true)
    try {
      await depsRef.current.imApi.clearAllConversationMessages(cid)
      showMessage('已清空消息', 'success')
      callbacksRef.current.notifyMessagesCleared(cid)
      callbacksRef.current.notifyUpdated()
    } catch (e) {
      showApiError(e, 'error')
    } finally {
      setClearingMessages(false)
    }
  }

  async function onDeleteConversation() {
    const cid = propsRef.current.conversationId.trim()
    if (!cid) return
    const ok = await confirmDanger({
      title: '删除会话',
      message: '将删除此会话及全部聊天记录，所有成员都无法再查看。确定删除？',
      confirmText: '删除',
    })
    if (ok !== 'confirm') return
    try {
      await depsRef.current.imApi.deleteConversation(cid)
      showMessage('会话已删除', 'success')
      handleClose()
      callbacksRef.current.notifyConversationGone(cid)
    } catch (e) {
      showApiError(e, 'error')
    }
  }

  async function setProjectLead(userId: string | null): Promise<boolean> {
    const p = linkedProjectRef.current
    if (!p?.id) return false
    if (!canEditProjectLead) {
      showMessage('仅项目拥有者或会话管理员可设置负责人', 'warning')
      return false
    }
    try {
      const updated = await depsRef.current.imApi.updateProject(p.id, {
        leadUserId: userId?.trim() ? userId.trim() : null,
      })
      setLinkedProject(updated)
      showMessage(
        userId?.trim() ? '已设置项目负责人' : '已清除项目负责人',
        'success',
      )
      callbacksRef.current.notifyUpdated()
      return true
    } catch (e) {
      showApiError(e, 'error')
      return false
    }
  }

  return {
    loading,
    conversation,
    members,
    nameEdit,
    clearingMessages,
    linkedProject,
    linkedCodeOwnerDisplay,
    linkedCodeLeadDisplay,
    canEditProjectLead,
    setProjectLead,
    pinned,
    muted,
    chatBackground,
    setConversationPinned,
    setConversationMuted,
    memberCount,
    isMultiPartyConversation,
    canEditConversationName,
    showLinkedProjectLocalPath,
    isAdmin,
    saveConversationName,
    onAddMember,
    onAddMembers,
    onRemoveMember,
    onLeaveConversation,
    onClearAllMessages,
    onDeleteConversation,
    /** React 额外：panes 需要写回本地状态（Vue 侧为 ref 直接赋值） */
    setNameEdit,
    setChatBackground,
    setConversation,
  }
}

export type ConversationManageSheetInstance = ReturnType<typeof useConversationManageSheet>