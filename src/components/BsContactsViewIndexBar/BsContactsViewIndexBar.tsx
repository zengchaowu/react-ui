import type { PointerEvent as ReactPointerEvent } from 'react'
import type { ContactIndexBarLetter } from '@zengchaowu/shared/functions/im/imContactIndexLetter'
import { CONTACT_INDEX_BAR_LETTERS } from '@zengchaowu/shared/functions/im/imContactIndexLetter'
import type { BsContactsViewIndexBarProps } from './types'
import { useChatImText as useCwText } from '../../i18n/domains/chatIm'

/** 通讯录右侧字母索引条：点击 / 滑动选中可用字母 */
export default function BsContactsViewIndexBar({
  activeLetters,
  activeLetter = null,
  density = 'default',
  onSelect,
}: BsContactsViewIndexBarProps) {
  const t = useCwText()

  const isCompact = density === 'compact'

  const letterButtonClass = isCompact
    ? 'flex h-[0.8125rem] w-full items-center justify-center [font-size:0.5625rem] leading-none transition-colors'
    : 'flex h-[0.95rem] w-full items-center justify-center [font-size:0.625rem] leading-none transition-colors'

  function letterButtonClasses(letter: ContactIndexBarLetter) {
    const stateClass = !activeLetters.has(letter)
      ? 'text-[var(--text-color-placeholder)] opacity-40'
      : activeLetter === letter
        ? 'font-semibold text-[var(--brand-color-6)]'
        : 'text-[var(--text-color-secondary)]'
    return [letterButtonClass, stateClass].join(' ')
  }

  function onLetterPointer(
    letter: ContactIndexBarLetter,
    event: ReactPointerEvent,
  ) {
    if (!activeLetters.has(letter)) return
    event.preventDefault()
    onSelect?.(letter)
  }

  function resolveLetterFromPointer(
    event: ReactPointerEvent,
  ): ContactIndexBarLetter | null {
    const target = event.target
    if (!(target instanceof HTMLElement)) return null
    const letter = target.dataset.contactIndexBarLetter as
      | ContactIndexBarLetter
      | undefined
    if (!letter || !CONTACT_INDEX_BAR_LETTERS.includes(letter)) return null
    if (!activeLetters.has(letter)) return null
    return letter
  }

  function onBarPointerMove(event: ReactPointerEvent) {
    const letter = resolveLetterFromPointer(event)
    if (letter) onSelect?.(letter)
  }

  const ariaLabel = t('chatIm.contacts.indexBarLabel')

  return (
    <nav
      className="absolute inset-y-0 right-0 z-[var(--z-index-above-high)] flex w-5 flex-col items-center justify-center py-2 select-none touch-none"
      aria-label={ariaLabel}
      onPointerDown={(event) => {
        event.preventDefault()
        onBarPointerMove(event)
      }}
      onPointerMove={(event) => {
        event.preventDefault()
        onBarPointerMove(event)
      }}
    >
      {CONTACT_INDEX_BAR_LETTERS.map((letter) => (
        <button
          key={letter}
          type="button"
          data-contact-index-bar-letter={letter}
          className={letterButtonClasses(letter)}
          disabled={!activeLetters.has(letter)}
          aria-label={t('chatIm.contacts.jumpToLetter', { letter })}
          onPointerDown={(event) => onLetterPointer(letter, event)}
        >
          {letter}
        </button>
      ))}
    </nav>
  )
}