import { useMemo, useState } from 'react'
import {
  buildImChoiceReplyText,
  readImChoiceDisplayProps,
} from '@zengchaowu/shared/functions/im/imDisplayExtra'
import { FOCUS_VISIBLE_INTERACTIVE_CLASS } from '@zengchaowu/ui-shared/functions/ui/focusStyles'
import {
  chatChoiceCardFooterClasses,
  chatChoiceCardHintClasses,
  chatChoiceCardQuestionClasses,
  chatChoiceCardRootClasses,
  chatChoiceCardTitleClasses,
  chatChoiceConfirmButtonClasses,
  chatChoiceOptionBadgeClasses,
  chatChoiceOptionBodyClasses,
  chatChoiceOptionButtonClasses,
  chatChoiceOptionButtonSelectedClasses,
  chatChoiceOptionDescriptionClasses,
  chatChoiceOptionLabelClasses,
  chatChoiceOptionListClasses,
} from '@zengchaowu/ui-shared/components/CwChatChoiceBlock/choiceCardStyles'
import { useCommonChatCellText } from '../../i18n/domains/commonChatCell'
import { CwIcon } from '../CwIcon'
import { CwMarkdown } from '../CwMarkdown'
import type { CwChatChoiceBlockProps } from './types'

function cls(...values: Array<string | false | undefined>): string {
  return values.filter(Boolean).join(' ')
}

export function CwChatChoiceBlock({
  displayProps,
  chatMessageId,
  disabled = false,
  className,
  onPick,
}: CwChatChoiceBlockProps) {
  const t = useCommonChatCellText()
  const choice = useMemo(() => readImChoiceDisplayProps(displayProps), [displayProps])
  /** 已选中（多选未提交）/ 已提交（单选点击即提交） */
  const [pickedIds, setPickedIds] = useState<string[]>([])
  const [submitted, setSubmitted] = useState(false)

  if (!choice) return null

  const isSelected = (id: string) => pickedIds.includes(id)

  const emitPick = (ids: string[]) => {
    const text = buildImChoiceReplyText(ids)
    if (!text) return
    setPickedIds(ids)
    setSubmitted(true)
    onPick?.({ optionIds: ids, text })
  }

  const onOptionClick = (id: string) => {
    if (disabled || submitted) return
    if (!choice.multiSelect) {
      emitPick([id])
      return
    }
    setPickedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    )
  }

  const onConfirm = () => {
    if (disabled || submitted || pickedIds.length === 0) return
    emitPick([...pickedIds])
  }

  return (
    <div
      className={cls(chatChoiceCardRootClasses, className)}
      data-chat-message-id={chatMessageId}
      data-cw-chat-message-bubble-body=""
      data-cw-chat-choice=""
    >
      {choice.title ? <div className={chatChoiceCardTitleClasses}>{choice.title}</div> : null}
      <CwMarkdown
        content={choice.question}
        size="small"
        contentTextClass={chatChoiceCardQuestionClasses}
      />
      <div className={chatChoiceOptionListClasses} role="group">
        {choice.options.map((option) => (
          <button
            key={option.id}
            type="button"
            className={cls(
              chatChoiceOptionButtonClasses,
              FOCUS_VISIBLE_INTERACTIVE_CLASS,
              isSelected(option.id) ? chatChoiceOptionButtonSelectedClasses : '',
            )}
            disabled={disabled || submitted}
            aria-pressed={isSelected(option.id) ? 'true' : 'false'}
            data-cw-chat-choice-option={option.id}
            onClick={() => onOptionClick(option.id)}
          >
            <span className={chatChoiceOptionBadgeClasses}>{option.id}</span>
            <span className={chatChoiceOptionBodyClasses}>
              <span className={chatChoiceOptionLabelClasses}>{option.label}</span>
              {option.description ? (
                <span className={chatChoiceOptionDescriptionClasses}>{option.description}</span>
              ) : null}
            </span>
            {choice.multiSelect && isSelected(option.id) ? (
              <CwIcon
                name="common--action--check-line"
                prefix="icon"
                size={0.875}
                className="shrink-0 text-[var(--brand-color-6)]"
              />
            ) : null}
          </button>
        ))}
      </div>
      {choice.multiSelect ? (
        <div className={chatChoiceCardFooterClasses}>
          <span className={chatChoiceCardHintClasses}>
            {t('commonChatCell.choice.multiSelectHint')}
          </span>
          <button
            type="button"
            className={cls(chatChoiceConfirmButtonClasses, FOCUS_VISIBLE_INTERACTIVE_CLASS)}
            disabled={disabled || submitted || pickedIds.length === 0}
            onClick={onConfirm}
          >
            {t('commonChatCell.choice.confirm')}
          </button>
        </div>
      ) : choice.allowFreeText ? (
        <div className={chatChoiceCardFooterClasses}>
          <span className={chatChoiceCardHintClasses}>
            {t('commonChatCell.choice.freeTextHint')}
          </span>
        </div>
      ) : null}
    </div>
  )
}

export default CwChatChoiceBlock
