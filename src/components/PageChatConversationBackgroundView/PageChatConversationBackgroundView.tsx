import { useMemo, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { isImageFile } from '@zengchaowu/shared/functions/file/inferMediaType'
import { APP_PAGE_SCROLL_SAFE_BOTTOM_CLASS } from '@zengchaowu/ui-shared/constants/appSafeAreaClasses'
import { chatConversationManagePageClass } from '@zengchaowu/shared/constants/chat/chatConversationManageCellGroupStyles'
import {
  CONVERSATION_BG_DEFAULT_ID,
  isCustomConversationBackground,
  normalizeConversationBackgroundPrefValue,
} from '@zengchaowu/shared/constants/imConversationBackground'
import { CwCell } from '../CwCell/CwCell'
import { CwCellGroup } from '../CwCell/CwCellGroup'
import { CwIcon } from '../CwIcon'
import { CwLoading } from '../CwLoading'
import CwChatMobileSubPage from '../CwChatMobileSubPage/CwChatMobileSubPage'
import { showApiError, showMessage } from '../../utils/appMessage'
import { useCommonText as useCwText } from '../../i18n/domains/common'

export interface PageChatConversationBackgroundViewProps {
  conversationId: string
  initialBackgroundId: string
  /** 清除自定义背景并恢复默认（app 侧组装 dexie/storage） */
  clearCustomConversationBackground: (conversationId: string) => Promise<void>
  /** 压缩相册图片并保存为自定义背景，返回背景 id（app 侧组装） */
  saveCustomConversationBackground: (conversationId: string, file: File) => Promise<string>
  /** 返回（对应 Vue `back` 事件） */
  onBack?: () => void
  /** 背景已保存（对应 Vue `saved` 事件） */
  onSaved?: (backgroundId: string) => void
}

/** 会话聊天背景设置页 */
export default function PageChatConversationBackgroundView({
  conversationId,
  initialBackgroundId,
  clearCustomConversationBackground,
  saveCustomConversationBackground,
  onBack,
  onSaved,
}: PageChatConversationBackgroundViewProps) {
  const t = useCwText()

  const [selectedId, setSelectedId] = useState(() =>
    normalizeConversationBackgroundPrefValue(initialBackgroundId),
  )
  const [saving, setSaving] = useState(false)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const isDefaultSelected = useMemo(
    () => selectedId === CONVERSATION_BG_DEFAULT_ID,
    [selectedId],
  )
  const isCustomSelected = useMemo(
    () => isCustomConversationBackground(selectedId),
    [selectedId],
  )

  async function persistDefaultBackground() {
    const cid = conversationId.trim()
    if (!cid || saving) return
    setSaving(true)
    try {
      await clearCustomConversationBackground(cid)
      setSelectedId(CONVERSATION_BG_DEFAULT_ID)
      onSaved?.(CONVERSATION_BG_DEFAULT_ID)
      showMessage(t('common.conversationBackground.updated'), 'success')
      onBack?.()
    } catch (error: unknown) {
      showApiError(error, 'error')
    } finally {
      setSaving(false)
    }
  }

  function onPickDefault() {
    if (saving || isDefaultSelected) return
    void persistDefaultBackground()
  }

  function openAlbumPicker() {
    if (saving) return
    fileInputRef.current?.click()
  }

  async function onAlbumFileChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target
    const file = input.files?.[0]
    input.value = ''
    if (!file || saving) return
    if (!isImageFile(file)) {
      showMessage(t('common.conversationBackground.pickImage'), 'warning')
      return
    }
    setSaving(true)
    try {
      const bgId = await saveCustomConversationBackground(conversationId, file)
      setSelectedId(bgId)
      onSaved?.(bgId)
      showMessage(t('common.conversationBackground.updated'), 'success')
      onBack?.()
    } catch (error: unknown) {
      showApiError(error, 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <CwChatMobileSubPage
      title={t('common.conversationBackground.title')}
      pageClass={chatConversationManagePageClass}
      onBack={() => onBack?.()}
    >
      <div
        className={[
          'relative flex h-full min-h-0 flex-col overflow-y-auto pt-2',
          APP_PAGE_SCROLL_SAFE_BOTTOM_CLASS,
        ]
          .filter(Boolean)
          .join(' ')}
      >
        {saving ? (
          <div className="pointer-events-none absolute inset-0 z-[var(--z-index-above-high)] flex items-center justify-center bg-[var(--chat-message-area-bg)]/60">
            <CwLoading type="spinner" size="medium" />
          </div>
        ) : null}

        <section className="mb-3 px-4">
          <p className="m-0 mb-3 text-xs text-[var(--text-color-placeholder)]">
            {t('common.conversationBackground.choose')}
          </p>
          <div className="flex gap-6">
            <button
              type="button"
              className="flex flex-col items-center gap-1.5 rounded-md p-1 transition-colors hover:bg-[var(--bg-color-component-hover)] disabled:opacity-60"
              disabled={saving}
              onClick={onPickDefault}
            >
              <span
                className="relative h-12 w-12 overflow-hidden rounded-md border border-[var(--border-color)]"
                style={{ background: 'var(--chat-message-area-bg)' }}
              >
                {isDefaultSelected ? (
                  <span className="absolute inset-0 flex items-center justify-center bg-[var(--overlay-scrim-video)]">
                    <CwIcon
                      name="common--status--radio-filled"
                      prefix="icon"
                      size={1.25}
                      className="text-white"
                    />
                  </span>
                ) : null}
              </span>
              <span className="text-[0.6875rem] leading-none text-[var(--text-color-secondary)]">
                {t('common.conversationBackground.default')}
              </span>
            </button>
            <button
              type="button"
              className="flex flex-col items-center gap-1.5 rounded-md p-1 transition-colors hover:bg-[var(--bg-color-component-hover)] disabled:opacity-60"
              disabled={saving}
              onClick={openAlbumPicker}
            >
              <span className="relative flex h-12 w-12 items-center justify-center overflow-hidden rounded-md border border-dashed border-[var(--border-color)] bg-[var(--bg-color-container)]">
                <CwIcon
                  name="common--media--image-line"
                  prefix="icon"
                  size={1.25}
                  className="text-[var(--text-color-secondary)]"
                />
                {isCustomSelected ? (
                  <span className="absolute inset-0 flex items-center justify-center bg-[var(--overlay-scrim-video)]">
                    <CwIcon
                      name="common--status--radio-filled"
                      prefix="icon"
                      size={1.25}
                      className="text-white"
                    />
                  </span>
                ) : null}
              </span>
              <span className="text-[0.6875rem] leading-none text-[var(--text-color-secondary)]">
                {t('common.conversationBackground.album')}
              </span>
            </button>
          </div>
        </section>

        {isCustomSelected ? (
          <CwCellGroup appearance="inset-group">
            <CwCell
              title={t('common.conversationBackground.restoreDefault')}
              clickable={!saving}
              showArrow
              showUnderline={false}
              onClick={onPickDefault}
            />
          </CwCellGroup>
        ) : null}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={onAlbumFileChange}
        />
      </div>
    </CwChatMobileSubPage>
  )
}