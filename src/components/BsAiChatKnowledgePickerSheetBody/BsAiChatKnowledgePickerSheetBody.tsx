import { useState } from 'react'
import { CwButton } from '../CwButton'
import { CwCell, CwCellGroup } from '../CwCell'
import { CwDiv } from '../CwDiv'
import type { KnowledgeCollection } from './types'
import { useAiChatListText } from '../../i18n/domains/aiChatList'

export interface BsAiChatKnowledgePickerSheetBodyProps {
  collections: KnowledgeCollection[]
  selectedCollectionIds?: string[]
  close: () => void
  onConfirm: (ids: string[]) => void
}

/** 知识库选择 Sheet 内容：草稿多选 + 取消 / 确定 */
export function BsAiChatKnowledgePickerSheetBody({
  collections,
  selectedCollectionIds = [],
  close,
  onConfirm,
}: BsAiChatKnowledgePickerSheetBodyProps) {
  const t = useAiChatListText()
  const [draftIds, setDraftIds] = useState<string[]>([
    ...selectedCollectionIds,
  ])

  const selectedSet = new Set(draftIds)

  const selectedLabelClass =
    'text-[var(--brand-color-6)] [font-size:var(--font-size-body)]'

  function toggle(id: string) {
    const next = id.trim()
    if (!next) {
      setDraftIds([])
      return
    }
    const set = new Set(draftIds)
    if (set.has(next)) set.delete(next)
    else set.add(next)
    setDraftIds([...set])
  }

  function clearAll() {
    setDraftIds([])
  }

  function confirm() {
    onConfirm([...draftIds])
    close()
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <CwDiv className="min-h-0 flex-1 w-full pb-2 pt-1">
        <CwCellGroup appearance="sheet">
          <CwCell
            clickable
            showArrow={false}
            onClick={clearAll}
            titleSlot={<span>{t('aiChatList.knowledge.none')}</span>}
            rightSlot={
              draftIds.length === 0 ? (
                <span className={selectedLabelClass}>
                  {t('aiChatList.knowledge.selected')}
                </span>
              ) : null
            }
          />
          {collections.map((c) => (
            <CwCell
              key={c.id}
              clickable
              showArrow={false}
              onClick={() => toggle(c.id)}
              titleSlot={
                <span className="min-w-0 truncate">{c.name}</span>
              }
              rightSlot={
                selectedSet.has(c.id) ? (
                  <span className={selectedLabelClass}>
                    {t('aiChatList.knowledge.selected')}
                  </span>
                ) : null
              }
            />
          ))}
        </CwCellGroup>
      </CwDiv>
      <div className="flex shrink-0 gap-2 px-3 pb-3 pt-1">
        <CwButton className="flex-1" type="default" onClick={() => close()}>
          {t('aiChatList.common.cancel')}
        </CwButton>
        <CwButton className="flex-1" type="primary" onClick={confirm}>
          {t('aiChatList.common.confirm')}
        </CwButton>
      </div>
    </div>
  )
}

export default BsAiChatKnowledgePickerSheetBody