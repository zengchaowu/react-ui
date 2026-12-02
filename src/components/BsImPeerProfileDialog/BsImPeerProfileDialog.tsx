import { useEffect, useMemo, useState } from 'react'
import CwAvatar from '../CwAvatar/CwAvatar'
import CwButton from '../CwButton/CwButton'
import CwIcon from '../CwIcon/CwIcon'
import CwLoading from '../CwLoading/CwLoading'
import { CHAT_DEFAULT_AVATAR_SRC } from '../../chatKit/constants/chatDefaultAvatar'
import { useImApi, type ImUserProfileCard } from '@zengchaowu/shared/functions/chat/api/im'
import { copyTextWithChatFeedback } from '../../chatKit/lib/copyTextWithChatFeedback'
import { showApiError, showMessage } from '../../utils/appMessage'
import {
  getAdminImDb,
  imDbUpsertUserProfiles,
} from '@zengchaowu/shared/functions/im/adminImDexie/facade'
import { getAuthSub } from '@zengchaowu/shared/functions/auth/jwtSub'
import type { BsImPeerProfileDialogProps } from './types'
import { useChatImText as useCwText } from '../../i18n/domains/chatIm'

/** IM 用户资料卡（等价 Vue `BsImPeerProfileDialog`）：拉取资料 + 加好友 / 发消息 / 移除成员 */
export default function BsImPeerProfileDialog({
  peerUserId,
  seedName,
  seedAvatar,
  showRemoveMember,
  onRemoveMember,
  onStartChat,
  close,
}: BsImPeerProfileDialogProps) {
  const t = useCwText()

  const imApi = useImApi()
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [card, setCard] = useState<ImUserProfileCard | null>(null)
  const [adding, setAdding] = useState(false)
  const [removing, setRemoving] = useState(false)
  const [startingChat, setStartingChat] = useState(false)

  const displayName = useMemo(
    () => card?.name || seedName || peerUserId,
    [card, seedName, peerUserId],
  )
  const displayAvatar = useMemo(() => card?.avatar || seedAvatar, [card, seedAvatar])

  const myUserId = useMemo(() => getAuthSub()?.trim() ?? '', [])

  const isSelfProfile = useMemo(() => {
    const id = peerUserId.trim()
    if (!id) return false
    if (card?.isSelf === true) return true
    return !!myUserId && id === myUserId
  }, [card, myUserId, peerUserId])

  /** 非好友：头像右下角品牌色圆形加号 */
  const showAddFriendOnAvatar = useMemo(
    () => !loading && !loadError && !isSelfProfile && !!card && !card.isContact,
    [card, isSelfProfile, loadError, loading],
  )

  /** 非本人资料：底栏发送消息（无需先加好友）；会话管理员可额外移除成员 */
  const showActionBar = useMemo(
    () => !isSelfProfile && !loading && !loadError,
    [isSelfProfile, loadError, loading],
  )

  useEffect(() => {
    void (async () => {
      const id = peerUserId.trim()
      if (!id) {
        setLoadError(t('chatIm.peerProfile.invalidUserId'))
        setLoading(false)
        return
      }
      try {
        const profile = await imApi.getUserProfileCard(id)
        setCard(profile)
        const db = await getAdminImDb(getAuthSub())
        if (db && profile) {
          await imDbUpsertUserProfiles(db, [
            {
              user_id: profile.userId,
              display_name: profile.name,
              avatar_url: profile.avatar,
              updated_at: new Date().toISOString(),
            },
          ])
        }
      } catch (e) {
        setLoadError(e instanceof Error ? e.message : t('chatIm.peerProfile.loadFailed'))
      } finally {
        setLoading(false)
      }
    })()
  }, [peerUserId])

  function handleRemoveMember() {
    if (!showRemoveMember || !onRemoveMember) return
    setRemoving(true)
    try {
      onRemoveMember()
      close()
    } finally {
      setRemoving(false)
    }
  }

  async function handleStartChat() {
    if (isSelfProfile) {
      showMessage(t('chatIm.peerProfile.cannotMessageSelf'), 'warning')
      return
    }
    if (!onStartChat) return
    setStartingChat(true)
    try {
      await onStartChat()
    } catch (e) {
      showApiError(e)
    } finally {
      setStartingChat(false)
    }
  }

  async function copyPeerUserId() {
    const id = peerUserId.trim()
    if (!id) return
    await copyTextWithChatFeedback(id, {
      successMessage: t('chatIm.peerProfile.userIdCopied'),
    })
  }

  async function handleAddFriend() {
    const id = peerUserId.trim()
    if (!id || card?.isContact) return
    setAdding(true)
    try {
      const created = await imApi.createContact({ peerUserId: id })
      showMessage(t('chatIm.peerProfile.friendAdded'), 'success')
      const nextCard: ImUserProfileCard = {
        userId: id,
        name: displayName,
        ...(displayAvatar ? { avatar: displayAvatar } : {}),
        isContact: true,
        contactId: created.id,
      }
      setCard(nextCard)
      const db = await getAdminImDb(getAuthSub())
      if (db && nextCard) {
        await imDbUpsertUserProfiles(db, [
          {
            user_id: nextCard.userId,
            display_name: nextCard.name,
            avatar_url: nextCard.avatar,
            updated_at: new Date().toISOString(),
          },
        ])
      }
    } catch (e) {
      showMessage(
        e instanceof Error ? e.message : t('chatIm.peerProfile.addFriendFailed'),
        'error',
      )
    } finally {
      setAdding(false)
    }
  }

  return (
    <div className="w-full min-w-0 max-w-full">
      <div className="flex min-w-0 flex-col gap-2">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-6">
            <CwLoading type="spinner" size="medium" />
          </div>
        ) : loadError ? (
          <div className="space-y-2 py-5 text-center">
            <CwIcon
              name="common--status--info-filled"
              prefix="icon"
              size={2.25}
              className="text-[var(--error-color-6)]"
            />
            <div className="text-xs text-[var(--error-color-6)]">{loadError}</div>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-2">
              {/* 外框 h-[3.625rem] 为角标下溢留白；角标相对 52×52 头像底边定位（约 2/3 压在头像上） */}
              <div className="relative h-[3.625rem] w-[3.25rem] shrink-0 overflow-visible self-center">
                <div className="relative size-[3.25rem] overflow-visible">
                  <CwAvatar
                    src={displayAvatar}
                    fallbackSrc={CHAT_DEFAULT_AVATAR_SRC}
                    text={displayName}
                    shape="square"
                    appearance="ring-bordered"
                    size={3.25}
                    className="shadow-sm"
                  />
                  {showAddFriendOnAvatar ? (
                    <button
                      type="button"
                      className="absolute left-1/2 top-full z-[var(--z-index-above-high)] inline-flex size-4 shrink-0 -translate-x-1/2 -translate-y-2/3 items-center justify-center rounded-full border border-[var(--bg-color-container)] bg-[var(--brand-color-6)] text-[var(--button-primary-onbrand-fg)] shadow-sm outline-none transition-colors hover:bg-[var(--brand-color-hover)] focus-visible:ring-2 focus-visible:ring-[var(--brand-color-focus)] focus-visible:ring-offset-1 disabled:opacity-70"
                      disabled={adding}
                      aria-label={t('chatIm.peerProfile.addFriend')}
                      onClick={() => void handleAddFriend()}
                    >
                      {adding ? (
                        <CwLoading type="spinner" appearance="inverseTiny" />
                      ) : (
                        <CwIcon name="common--status--plus-line" prefix="icon" size={0.625} />
                      )}
                    </button>
                  ) : null}
                </div>
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate [font-size:var(--chat-conversation-title-font-size)] leading-snug text-[var(--text-color-primary)]">
                  {displayName}
                </div>
                <div
                  className="mt-0.5 min-w-0 font-mono [font-size:var(--font-size-caption)] leading-normal text-[var(--text-color-secondary)]"
                  title={t('chatIm.peerProfile.userId')}
                >
                  <span className="break-all align-middle">ID: {peerUserId}</span>
                  <button
                    type="button"
                    className="ml-0.5 inline-flex shrink-0 items-center justify-center rounded p-px align-middle text-[var(--text-color-secondary)] transition-colors hover:bg-[var(--bg-color-component-hover)] hover:text-[var(--text-color-primary)]"
                    aria-label={t('chatIm.peerProfile.copyUserId')}
                    onClick={() => void copyPeerUserId()}
                  >
                    <CwIcon
                      name="common--action--copy-line"
                      prefix="icon"
                      size={0.875}
                      className="pointer-events-none"
                    />
                  </button>
                </div>
              </div>
            </div>

            {showActionBar ? (
              <>
                <div className="h-0 w-full hairline-border-t border-[var(--border-color)]" />

                <div className="flex w-full items-stretch gap-2">
                  <CwButton
                    type="primary"
                    size="medium"
                    className="h-9 min-h-9 w-full min-w-0 flex-1"
                    loading={startingChat}
                    onClick={() => void handleStartChat()}
                  >
                    {t('chatIm.peerProfile.sendMessage')}
                  </CwButton>

                  {showRemoveMember ? (
                    <CwButton
                      type="danger"
                      size="medium"
                      className="h-9 min-h-9 w-full min-w-0 flex-1"
                      loading={removing}
                      onClick={handleRemoveMember}
                    >
                      {t('chatIm.peerProfile.removeMember')}
                    </CwButton>
                  ) : null}
                </div>
              </>
            ) : null}
          </>
        )}
      </div>
    </div>
  )
}