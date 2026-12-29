/**
 * 跨文档同步组管理弹窗（React 端）。
 *
 * 与 Vue 端 BsDocumentSyncGroupDialog.vue 对齐：状态和异步操作来自
 * ui-shared 框架无关控制器，组件只负责表单与列表渲染。
 */
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { copyTextToClipboard } from '@zengchaowu/shared/functions/dom/copyTextToClipboard'
import type { BsDocumentSyncGroupPort } from '@zengchaowu/ui-shared/components/BsDocumentEditor/types'
import {
  createDocSyncGroupPanelController,
  type DocSyncGroupPanelController,
  type DocSyncGroupPanelErrorCode,
} from '@zengchaowu/ui-shared/components/BsDocumentEditor/syncGroup/docSyncGroupPanelController'
import {
  acquireOverlayBodyScrollLock,
  releaseOverlayBodyScrollLock,
} from '@zengchaowu/ui-shared/constants/overlayBodyScrollLock'
import { CwButton } from '../CwButton/CwButton'
import { CwIcon } from '../CwIcon/CwIcon'
import { CwLoading } from '../CwLoading/CwLoading'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'
import { showMessage } from '../../utils/appMessage'

export interface BsDocumentSyncGroupDialogProps {
  open: boolean
  port?: BsDocumentSyncGroupPort | null
  docId?: string | null
  target?: { path: number[]; syncId: string; blockId?: string } | null
  onUpdateOpen: (open: boolean) => void
  onBind?: (payload: { path: number[]; syncId: string; groupId: string; inviteCode?: string }) => void
}

export function BsDocumentSyncGroupDialog({
  open,
  port,
  docId,
  target,
  onUpdateOpen,
  onBind,
}: BsDocumentSyncGroupDialogProps) {
  const t = useCommonDocEditorText()
  const [copied, setCopied] = useState(false)
  const controllerRef = useRef<DocSyncGroupPanelController | null>(null)
  if (!controllerRef.current) {
    controllerRef.current = createDocSyncGroupPanelController({
      get port() {
        return port ?? null
      },
      getCurrentDocId: () => docId ?? null,
    })
  }
  const controller = controllerRef.current
  const snapshot = useSyncExternalStore(controller.subscribe, controller.getSnapshot)

  useEffect(() => {
    if (!open) return undefined
    acquireOverlayBodyScrollLock()
    void controller.open()
    const onWindowKeydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        if (!snapshot.busy) onUpdateOpen(false)
      }
    }
    window.addEventListener('keydown', onWindowKeydown, true)
    return () => {
      releaseOverlayBodyScrollLock()
      window.removeEventListener('keydown', onWindowKeydown, true)
      setCopied(false)
    }
  }, [controller, onUpdateOpen, open, snapshot.busy])

  const errorText = useMemo(() => {
    const code = snapshot.errorCode
    if (!code) return ''
    const map: Record<Exclude<DocSyncGroupPanelErrorCode, null>, string> = {
      portUnavailable: t('commonDocEditor.syncGroupUnavailable'),
      listUnavailable: t('commonDocEditor.syncGroupListUnavailable'),
      detailUnavailable: t('commonDocEditor.syncGroupDetailUnavailable'),
      createUnavailable: t('commonDocEditor.syncGroupCreateUnavailable'),
      joinUnavailable: t('commonDocEditor.syncGroupJoinUnavailable'),
      leaveUnavailable: t('commonDocEditor.syncGroupLeaveUnavailable'),
      associateUnavailable: t('commonDocEditor.syncGroupAssociateUnavailable'),
      removeDocUnavailable: t('commonDocEditor.syncGroupRemoveUnavailable'),
      deleteUnavailable: t('commonDocEditor.syncGroupDeleteUnavailable'),
      loadFailed: t('commonDocEditor.syncGroupLoadFailed'),
      createFailed: t('commonDocEditor.syncGroupCreateFailed'),
      joinFailed: t('commonDocEditor.syncGroupJoinFailed'),
      leaveFailed: t('commonDocEditor.syncGroupLeaveFailed'),
      associateFailed: t('commonDocEditor.syncGroupAssociateFailed'),
      removeDocFailed: t('commonDocEditor.syncGroupRemoveFailed'),
      deleteFailed: t('commonDocEditor.syncGroupDeleteFailed'),
    }
    return map[code] ?? t('commonDocEditor.syncGroupLoadFailed')
  }, [snapshot.errorCode, t])

  if (!open) return null

  const currentGroup = snapshot.currentGroup
  const members = currentGroup?.members ?? []
  const docs = currentGroup?.docs ?? []
  const available = Boolean(port)

  function roleLabel(role?: string | null): string {
    if (role === 'owner') return t('commonDocEditor.syncGroupRoleOwner')
    if (role === 'editor') return t('commonDocEditor.syncGroupRoleEditor')
    if (role === 'reader') return t('commonDocEditor.syncGroupRoleReader')
    return role || t('commonDocEditor.syncGroupRoleMember')
  }

  async function createFromBlock() {
    if (!target) return
    const result = await controller.createGroupForCurrentBlock({
      syncId: target.syncId,
      sourceBlockId: target.blockId,
    })
    if (result) {
      onBind?.({
        path: target.path,
        syncId: target.syncId,
        groupId: result.groupId,
        inviteCode: result.inviteCode,
      })
      showMessage(t('commonDocEditor.syncGroupCreated'), 'success')
    }
  }

  async function copyInviteCode() {
    const code = currentGroup?.inviteCode
    if (!code) return
    const ok = await copyTextToClipboard(code)
    setCopied(Boolean(ok))
    showMessage(
      ok ? t('commonDocEditor.syncGroupInviteCopied') : t('commonDocEditor.syncGroupInviteCopyFailed'),
      ok ? 'success' : 'error',
    )
  }

  function requestClose() {
    if (snapshot.busy) return
    onUpdateOpen(false)
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[var(--z-index-modal)] flex items-center justify-center bg-[var(--mask-active)] p-4"
      role="presentation"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) requestClose()
      }}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-[46rem] flex-col overflow-hidden rounded-xl border border-[var(--border-color)] bg-[var(--bg-color-container)] shadow-[var(--shadow-2)]"
        role="dialog"
        aria-modal="true"
        aria-label={t('commonDocEditor.syncGroupDialogTitle')}
      >
        <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-[var(--border-color)] px-4">
          <h2 className="min-w-0 flex-1 truncate text-sm font-semibold text-[var(--text-color-primary)]">
            {t('commonDocEditor.syncGroupDialogTitle')}
          </h2>
          <CwButton
            shape="circle"
            variant="text"
            size="small"
            aria-label={t('commonDocEditor.close')}
            onClick={requestClose}
          >
            <CwIcon name="common--status--close-line" prefix="icon" size={0.9} />
          </CwButton>
        </div>

        <div className="min-h-[20rem] flex-1 overflow-auto p-4">
          {!available ? (
            <div className="flex min-h-[16rem] flex-col items-center justify-center gap-2 text-center text-sm text-[var(--text-color-secondary)]">
              <CwIcon name="common--status--information-line" prefix="icon" size={2} />
              {t('commonDocEditor.syncGroupUnavailable')}
            </div>
          ) : (
            <>
              {errorText ? (
                <div className="mb-3 flex items-start justify-between gap-3 rounded-md border border-[var(--danger-color-3)] bg-[var(--danger-color-1)] px-3 py-2 text-xs text-[var(--danger-color-6)]">
                  <span>{errorText}</span>
                  <button type="button" className="shrink-0 underline" onClick={() => controller.clearError()}>
                    {t('commonDocEditor.syncGroupDismissError')}
                  </button>
                </div>
              ) : null}

              {target ? (
                <section className="mb-4 rounded-lg border border-[var(--border-color)] p-3">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <h3 className="text-sm font-medium text-[var(--text-color-primary)]">
                        {t('commonDocEditor.syncGroupEnableTitle')}
                      </h3>
                      <p className="mt-1 text-xs leading-5 text-[var(--text-color-secondary)]">
                        {t('commonDocEditor.syncGroupEnableDesc')}
                      </p>
                    </div>
                    <CwButton
                      type="primary"
                      size="small"
                      loading={snapshot.busy === 'create'}
                      disabled={Boolean(snapshot.busy)}
                      onClick={createFromBlock}
                    >
                      {t('commonDocEditor.syncGroupCreate')}
                    </CwButton>
                  </div>
                </section>
              ) : null}

              <section className="mb-4 grid gap-2 sm:grid-cols-[1fr_auto]">
                <input
                  value={snapshot.inviteCodeInput}
                  type="text"
                  className="h-9 min-w-0 rounded-md border border-[var(--border-color)] bg-[var(--bg-color-container)] px-3 text-sm outline-none transition-colors focus:border-[var(--brand-color-6)]"
                  placeholder={t('commonDocEditor.syncGroupJoinPlaceholder')}
                  aria-label={t('commonDocEditor.syncGroupJoinLabel')}
                  onChange={(event) => controller.setInviteCodeInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') void controller.joinByInviteCode()
                  }}
                />
                <CwButton
                  size="small"
                  loading={snapshot.busy === 'join'}
                  disabled={Boolean(snapshot.busy) || !snapshot.inviteCodeInput.trim()}
                  onClick={() => void controller.joinByInviteCode()}
                >
                  {t('commonDocEditor.syncGroupJoin')}
                </CwButton>
              </section>

              {snapshot.busy === 'refresh' && snapshot.groups.length === 0 ? (
                <div className="flex min-h-[12rem] items-center justify-center">
                  <CwLoading size="medium" />
                </div>
              ) : null}

              {snapshot.busy !== 'refresh' && snapshot.groups.length === 0 ? (
                <div className="flex min-h-[12rem] flex-col items-center justify-center gap-2 text-center text-sm text-[var(--text-color-secondary)]">
                  <CwIcon name="common--file--group-line" prefix="icon" size={2} />
                  {t('commonDocEditor.syncGroupEmpty')}
                </div>
              ) : null}

              {snapshot.groups.length > 0 ? (
                <div className="grid gap-3 lg:grid-cols-[15rem_1fr]">
                  <aside className="max-h-[22rem] overflow-auto rounded-lg border border-[var(--border-color)] p-1">
                    {snapshot.groups.map((group) => (
                      <button
                        key={group.id}
                        type="button"
                        className={`flex w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-left text-sm transition-colors ${
                          group.id === snapshot.currentGroupId
                            ? 'bg-[var(--brand-color-1)] text-[var(--brand-color-7)]'
                            : 'text-[var(--text-color-primary)] hover:bg-[var(--bg-color-component-hover)]'
                        }`}
                        onClick={() => void controller.selectGroup(group.id)}
                      >
                        <span className="min-w-0 flex-1 truncate">{group.name || group.id}</span>
                        {group.role ? (
                          <span className="shrink-0 text-[10px] opacity-70">{roleLabel(group.role)}</span>
                        ) : null}
                      </button>
                    ))}
                  </aside>

                  {currentGroup ? (
                    <section className="min-w-0 rounded-lg border border-[var(--border-color)] p-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-semibold text-[var(--text-color-primary)]">
                            {currentGroup.name || currentGroup.id}
                          </h3>
                          <p className="mt-1 text-xs text-[var(--text-color-secondary)]">
                            {t('commonDocEditor.syncGroupMemberCount', {
                              count: currentGroup.memberCount ?? members.length,
                            })}
                            {' · '}
                            {t('commonDocEditor.syncGroupDocCount', {
                              count: currentGroup.docCount ?? docs.length,
                            })}
                          </p>
                        </div>
                        <div className="flex flex-wrap justify-end gap-1">
                          {currentGroup.inviteCode ? (
                            <CwButton size="small" onClick={() => void copyInviteCode()}>
                              <CwIcon name="common--action--file-copy-line" prefix="icon" size={0.85} className="mr-1" />
                              {copied ? t('commonDocEditor.syncGroupCopied') : t('commonDocEditor.syncGroupCopyInvite')}
                            </CwButton>
                          ) : null}
                          <CwButton
                            size="small"
                            loading={snapshot.busy === 'associate'}
                            disabled={Boolean(snapshot.busy) || !docId}
                            onClick={() => void controller.associateCurrentDoc()}
                          >
                            {t('commonDocEditor.syncGroupAssociateCurrent')}
                          </CwButton>
                        </div>
                      </div>

                      {currentGroup.inviteCode ? (
                        <div className="mt-3 flex items-center gap-2 rounded-md bg-[var(--bg-color-secondary-container)] px-3 py-2 text-xs">
                          <span className="text-[var(--text-color-secondary)]">
                            {t('commonDocEditor.syncGroupInviteCode')}
                          </span>
                          <code className="min-w-0 flex-1 truncate font-mono text-[var(--text-color-primary)]">
                            {currentGroup.inviteCode}
                          </code>
                        </div>
                      ) : null}

                      <div className="mt-4 grid gap-4 md:grid-cols-2">
                        <div>
                          <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--text-color-secondary)]">
                            {t('commonDocEditor.syncGroupMembers')}
                          </h4>
                          {members.length ? (
                            <ul className="space-y-1">
                              {members.map((member, index) => (
                                <li
                                  key={member.userId || index}
                                  className="flex items-center gap-2 rounded-md px-2 py-1 text-xs"
                                >
                                  <span className="flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--brand-color-2)] text-[10px] text-[var(--brand-color-7)]">
                                    {member.avatarUrl ? (
                                      <img src={member.avatarUrl} alt={member.name || ''} className="h-full w-full object-cover" />
                                    ) : (
                                      (member.name || member.userId || '?').slice(0, 1)
                                    )}
                                  </span>
                                  <span className="min-w-0 flex-1 truncate text-[var(--text-color-primary)]">
                                    {member.name || member.userId || '—'}
                                  </span>
                                  <span className="shrink-0 text-[var(--text-color-secondary)]">
                                    {roleLabel(member.role)}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="text-xs text-[var(--text-color-tertiary)]">{t('commonDocEditor.syncGroupNoMembers')}</p>
                          )}
                        </div>

                        <div>
                          <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--text-color-secondary)]">
                            {t('commonDocEditor.syncGroupDocs')}
                          </h4>
                          {docs.length ? (
                            <ul className="space-y-1">
                              {docs.map((doc) => (
                                <li key={doc.docId} className="flex items-center gap-2 rounded-md px-2 py-1 text-xs">
                                  <CwIcon
                                    name="common--file--file-line"
                                    prefix="icon"
                                    size={0.9}
                                    className="shrink-0 text-[var(--text-color-secondary)]"
                                  />
                                  <span className="min-w-0 flex-1 truncate text-[var(--text-color-primary)]">
                                    {doc.title || doc.docId}
                                  </span>
                                  <button
                                    type="button"
                                    className="shrink-0 text-[var(--text-color-secondary)] transition-colors hover:text-[var(--danger-color-6)] disabled:opacity-40"
                                    disabled={snapshot.busy === 'removeDoc'}
                                    aria-label={t('commonDocEditor.syncGroupRemoveDoc')}
                                    onClick={() => void controller.removeDoc(doc.docId)}
                                  >
                                    <CwIcon name="common--action--close-line" prefix="icon" size={0.85} />
                                  </button>
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="text-xs text-[var(--text-color-tertiary)]">{t('commonDocEditor.syncGroupNoDocs')}</p>
                          )}
                        </div>
                      </div>

                      <div className="mt-5 flex flex-wrap justify-end gap-2 border-t border-[var(--border-color)] pt-3">
                        <CwButton
                          size="small"
                          loading={snapshot.busy === 'leave'}
                          disabled={Boolean(snapshot.busy)}
                          onClick={() => void controller.leaveCurrentGroup()}
                        >
                          {t('commonDocEditor.syncGroupLeave')}
                        </CwButton>
                        <CwButton
                          type="danger"
                          size="small"
                          loading={snapshot.busy === 'delete'}
                          disabled={Boolean(snapshot.busy) || currentGroup.role !== 'owner'}
                          onClick={() => void controller.deleteCurrentGroup()}
                        >
                          {t('commonDocEditor.syncGroupDelete')}
                        </CwButton>
                      </div>
                    </section>
                  ) : null}
                </div>
              ) : null}
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}
