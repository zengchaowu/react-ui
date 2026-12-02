import { useMemo, useState } from 'react'
import { chatNavBackIconName } from '@zengchaowu/shared/constants/chat/chatNavIcons'
import { CwIcon } from '../CwIcon'
import { CwSearchBar } from '../CwSearchBar'
import { CHAT_DEFAULT_AVATAR_SRC } from '../../chatKit/constants/chatDefaultAvatar'
import { useChatImText as useCwText } from '../../i18n/domains/chatIm'
import type { BsChatTransferMemberPickerPanelProps } from './types'
import './BsChatTransferMemberPickerPanel.css'

export default function BsChatTransferMemberPickerPanel({
  layoutHost = 'fullscreen',
  embedded = false,
  leadingNav = 'back',
  members,
  onCancel,
  onSelect,
}: BsChatTransferMemberPickerPanelProps) {
  const t = useCwText()

  const [keyword, setKeyword] = useState('')

  const filteredMembers = useMemo(() => {
    const q = keyword.trim().toLowerCase()
    const list = [...members]
    list.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'))
    if (!q) return list
    return list.filter((m) => m.name.toLowerCase().includes(q))
  }, [keyword, members])

  const groupedMembers = useMemo(() => {
    const groups = new Map<string, typeof filteredMembers>()
    for (const member of filteredMembers) {
      const ch = member.name.trim()[0] ?? '#'
      const key = /[A-Za-z]/.test(ch) ? ch.toUpperCase() : ch
      const bucket = groups.get(key) ?? []
      bucket.push(member)
      groups.set(key, bucket)
    }
    return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b, 'zh-CN'))
  }, [filteredMembers])

  const indexLetters = useMemo(
    () => groupedMembers.map(([letter]) => letter),
    [groupedMembers],
  )

  return (
    <div
      className={[
        'chat-transfer-picker',
        layoutHost === 'dialog' && 'chat-transfer-picker--in-dialog',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {!embedded ? (
        <header className="chat-transfer-picker__nav">
          {leadingNav === 'back' ? (
            <button
              type="button"
              className="chat-transfer-picker__nav-btn"
              aria-label={t('chatIm.common.back')}
              onClick={() => onCancel?.()}
            >
              <CwIcon name={chatNavBackIconName} prefix="icon" size={1.375} />
            </button>
          ) : (
            <span className="chat-transfer-picker__nav-spacer" aria-hidden="true" />
          )}
          <h1 className="chat-transfer-picker__nav-title">
            {t('chatIm.transfer.pickerTitle')}
          </h1>
          {leadingNav === 'close' ? (
            <button
              type="button"
              className="chat-transfer-picker__nav-btn"
              aria-label={t('chatIm.common.close')}
              onClick={() => onCancel?.()}
            >
              <CwIcon name="common--status--close-line" prefix="icon" size={1.375} />
            </button>
          ) : (
            <span className="chat-transfer-picker__nav-spacer" aria-hidden="true" />
          )}
        </header>
      ) : null}

      <div className="chat-transfer-picker__search-wrap">
        <CwSearchBar
          value={keyword}
          placeholder={t('chatIm.transfer.searchPlaceholder')}
          showButton={false}
          onChange={setKeyword}
        />
      </div>

      <div className="chat-transfer-picker__body">
        <div className="chat-transfer-picker__list">
          {groupedMembers.map(([letter, rows]) => (
            <section key={letter} className="chat-transfer-picker__section">
              <p className="chat-transfer-picker__section-letter">{letter}</p>
              {rows.map((member) => (
                <button
                  key={member.userId}
                  type="button"
                  className="chat-transfer-picker__row"
                  onClick={() => onSelect?.(member)}
                >
                  <img
                    className="chat-transfer-picker__avatar"
                    src={member.avatar || CHAT_DEFAULT_AVATAR_SRC}
                    alt=""
                    draggable="false"
                    decoding="async"
                  />
                  <span className="chat-transfer-picker__name">{member.name}</span>
                </button>
              ))}
            </section>
          ))}

          {!filteredMembers.length ? (
            <p className="chat-transfer-picker__empty">
              {t('chatIm.transfer.emptyMembers')}
            </p>
          ) : null}
        </div>

        {indexLetters.length ? (
          <aside className="chat-transfer-picker__index" aria-hidden="true">
            {indexLetters.map((letter) => (
              <span key={letter}>{letter}</span>
            ))}
          </aside>
        ) : null}
      </div>
    </div>
  )
}