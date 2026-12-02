import { useMemo } from 'react'
import { CwCell, CwCellGroup } from '../CwCell'
import { CwEmptyState } from '../CwEmptyState'
import { CwGrid } from '../CwGrid'
import { CwIcon } from '../CwIcon'
import BsAiChatAttachGridCell from '../BsAiChatAttachGridCell/BsAiChatAttachGridCell'
import {
  buildAiChatAttachSheetConfig,
  type AiChatAttachSheetAction,
  type AiChatAttachSheetConfig,
} from '../aiChat/attachSheetConfig'
import { bsAiChatAttachCellIconStyles } from '../aiChat/constants'
import { useAiChatMainText } from '../../i18n/domains/aiChatMain'

export interface BsAiChatAttachSheetBodyProps {
  config?: AiChatAttachSheetConfig
  /** 选中附件动作 */
  onSelect?: (action: AiChatAttachSheetAction) => void
}

/** 附件抽屉内容：网格入口 + 清单入口，无可用项时给空态 */
export default function BsAiChatAttachSheetBody({
  config,
  onSelect,
}: BsAiChatAttachSheetBodyProps) {
  const t = useAiChatMainText()

  const resolvedConfig = useMemo(
    () => config ?? buildAiChatAttachSheetConfig(),
    [config],
  )

  const hasItems =
    resolvedConfig.grid.items.length > 0 || resolvedConfig.list.items.length > 0

  return (
    <div className="ai-chat-attach-sheet pb-3 pt-1">
      {hasItems ? (
        <>
          {resolvedConfig.grid.items.length > 0 ? (
            <CwGrid
              className="px-3"
              columns={resolvedConfig.grid.columns}
              gutter={resolvedConfig.grid.gutter}
              rowGap={resolvedConfig.grid.rowGap}
              align="top"
              justify="start"
            >
              {resolvedConfig.grid.items.map((item) => (
                <BsAiChatAttachGridCell
                  key={item.action}
                  label={item.label}
                  icon={item.icon}
                  onClick={() => onSelect?.(item.action)}
                />
              ))}
            </CwGrid>
          ) : null}

          {resolvedConfig.list.items.length > 0 ? (
            <CwCellGroup appearance="sheet" className="mt-2.5">
              {resolvedConfig.list.items.map((item) => (
                <CwCell
                  key={item.action}
                  clickable
                  showArrow
                  onClick={() => onSelect?.(item.action)}
                  titleSlot={
                    <span className="inline-flex min-w-0 items-center gap-3">
                      <CwIcon
                        name={item.icon}
                        prefix="icon"
                        size={bsAiChatAttachCellIconStyles.size ?? 1}
                        className={bsAiChatAttachCellIconStyles.class}
                        aria-hidden="true"
                      />
                      <span>{item.label}</span>
                    </span>
                  }
                  rightSlot={
                    item.right?.kind === 'text' ? (
                      <span className="[font-size:var(--font-size-body)] text-[var(--text-color-placeholder)]">
                        {item.right.text}
                      </span>
                    ) : null
                  }
                />
              ))}
            </CwCellGroup>
          ) : null}
        </>
      ) : (
        <div className="flex items-center justify-center px-3 py-6">
          <CwEmptyState
            size="small"
            appearance="compact"
            texts={{ defaultMessage: t('aiChatMain.attach.empty') }}
          />
        </div>
      )}
    </div>
  )
}