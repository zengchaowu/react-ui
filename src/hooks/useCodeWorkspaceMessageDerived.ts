import { useCallback, useMemo } from 'react'

import { buildWorkspacePathMentionItems } from '@zengchaowu/ui-shared/components/CwChatMessageComposer/functions/buildWorkspacePathMentionItems'
import type { CwMessageInputMentionItem } from '@zengchaowu/ui-shared/components/CwMessageInput/types'
import type { ChatMessage } from '@zengchaowu/shared/types/im-chat'
import { imMessageShortId } from '@zengchaowu/shared/functions/im/imMessageDisplayMap'
import { resolveCodeWorkspaceComposerPlaceholder } from '@zengchaowu/shared/functions/codeWorkspace/composerPlaceholders'
import {
  isGitDiffTabKey,
  parseGitDiffTabKey,
} from '@zengchaowu/shared/functions/codeWorkspace/gitDiffTab'
import { isSettingsTabKey } from '@zengchaowu/shared/functions/codeWorkspace/settingsTab'
import { isAgentBrowserTabKey } from '@zengchaowu/shared/functions/codeWorkspace/agentBrowserTab'
import type { GitChangeEntry } from '@zengchaowu/shared/functions/git/gitTypes'
import { useCodeWorkspaceText } from '../i18n/domains/codeWorkspace'

/** 成员资料最小结构（兼容各 IM 包的成员类型） */
export type CodeWorkspaceMentionMemberProfile = {
  id: string
  name?: string | null
  avatar?: string | null
}

/** 待发队列最小结构（兼容 chat-kit 的 PendingOutboundQueueItem） */
export type CodeWorkspacePendingOutboundItem = {
  clientMessageId: string
  content: string
  extraData?: Record<string, unknown>
}

/**
 * 派生状态依赖（React 版：Vue 的 Ref 入参改为当前值，宿主改状态后组件重渲染即可）。
 */
export interface CodeWorkspaceMessageDerivedDeps {
  chatMessages: ChatMessage[]
  memberProfiles: CodeWorkspaceMentionMemberProfile[]
  me: string | null
  openEditorPaths: string[]
  selectedPath: string | null
  treeDropRoot: string | null
  git: {
    staged: GitChangeEntry[]
    unstaged: GitChangeEntry[]
    untracked: GitChangeEntry[]
  }
  pendingOutboundQueue: CodeWorkspacePendingOutboundItem[]
  removePendingOutbound: (clientMessageId: string) => Promise<void> | void
  outboundHoldActive: boolean
}

/** 待发队列 dock 条目（附件数量仅在存在时出现） */
export interface CodeWorkspaceQueuedOutboundDockItem {
  clientMessageId: string
  content: string
  attachmentCount?: number
}

/**
 * 聊天派生状态域：
 * 待发队列过滤、占位文案、@ 提及项（成员 + 已打开文件 + Git 变更）。
 */
export function useCodeWorkspaceMessageDerived(deps: CodeWorkspaceMessageDerivedDeps) {
  const t = useCodeWorkspaceText()
  const {
    chatMessages,
    memberProfiles,
    me,
    openEditorPaths,
    selectedPath,
    treeDropRoot,
    git,
    pendingOutboundQueue,
    removePendingOutbound,
    outboundHoldActive,
  } = deps

  const pendingOutboundClientIds = useMemo(() => {
    const s = new Set<string>()
    for (const item of pendingOutboundQueue) {
      const id = String(item.clientMessageId ?? '').trim()
      if (id) s.add(id)
    }
    return s
  }, [pendingOutboundQueue])

  /** hold 队列中的草稿不进气泡列表（Cursor 式 dock） */
  const codeWorkspaceChatMessages = useMemo(
    () =>
      chatMessages.filter((m) => {
        const cmid = String(m.clientMessageId ?? '').trim()
        if (!cmid) return true
        return !pendingOutboundClientIds.has(cmid)
      }),
    [chatMessages, pendingOutboundClientIds],
  )

  const codeWorkspaceComposerPlaceholder = useMemo(
    () =>
      resolveCodeWorkspaceComposerPlaceholder({
        messageCount: codeWorkspaceChatMessages.length,
        outboundHoldActive,
      }),
    [codeWorkspaceChatMessages, outboundHoldActive],
  )

  const queuedOutboundDockItems = useMemo(
    (): CodeWorkspaceQueuedOutboundDockItem[] =>
      pendingOutboundQueue.map((item) => {
        const atts = item.extraData?.attachments
        const attachmentCount = Array.isArray(atts) ? atts.length : 0
        return {
          clientMessageId: item.clientMessageId,
          content: item.content,
          ...(attachmentCount > 0 ? { attachmentCount } : {}),
        }
      }),
    [pendingOutboundQueue],
  )

  const onRemoveQueuedOutbound = useCallback(
    async (clientMessageId: string) => {
      await removePendingOutbound(clientMessageId)
    },
    [removePendingOutbound],
  )

  const codeWorkspaceMentionResolver = useCallback(
    (userId: string) => {
      const p = memberProfiles.find((x) => x.id === userId)
      if (p?.name) return p.name
      if (me && userId === me) return t('codeWorkspace.mention.self')
      return imMessageShortId(userId)
    },
    [memberProfiles, me, t],
  )

  const codeWorkspaceMentionFilePaths = useMemo(() => {
    const set = new Set<string>()
    const add = (raw: string | null | undefined) => {
      const p = String(raw ?? '')
        .trim()
        .replace(/\\/g, '/')
      if (!p || isGitDiffTabKey(p) || isSettingsTabKey(p) || isAgentBrowserTabKey(p)) return
      const diff = parseGitDiffTabKey(p)
      set.add(diff ? diff.path : p)
    }
    for (const p of openEditorPaths) add(p)
    add(selectedPath)
    for (const e of git.staged) add(e.path)
    for (const e of git.unstaged) add(e.path)
    for (const e of git.untracked) add(e.path)
    return [...set]
  }, [openEditorPaths, selectedPath, git.staged, git.unstaged, git.untracked])

  const codeWorkspaceMessageInputMentionItems = useMemo(
    (): CwMessageInputMentionItem[] =>
      buildWorkspacePathMentionItems({
        members: memberProfiles,
        selfUserId: me,
        filePaths: codeWorkspaceMentionFilePaths,
        localRootPath: treeDropRoot,
        openRelPaths: openEditorPaths.filter(
          (p) => !isGitDiffTabKey(p) && !isSettingsTabKey(p) && !isAgentBrowserTabKey(p),
        ),
      }),
    [memberProfiles, me, codeWorkspaceMentionFilePaths, treeDropRoot, openEditorPaths],
  )

  return {
    pendingOutboundClientIds,
    codeWorkspaceChatMessages,
    codeWorkspaceComposerPlaceholder,
    queuedOutboundDockItems,
    onRemoveQueuedOutbound,
    codeWorkspaceMentionResolver,
    codeWorkspaceMentionFilePaths,
    codeWorkspaceMessageInputMentionItems,
  }
}