import CwSplit from '../CwSplit/CwSplit'
import type { BsCodeWorkspaceIdeMainRegionProps } from './types'
import { useCodeWorkspaceText as useCwText } from '../../i18n/domains/codeWorkspace'

/** IDE 主区：编辑区 / 底栏纵向分配 + 右侧对话栏横向分配 */
export default function BsCodeWorkspaceIdeMainRegion({
  chatSize = '68%',
  bottomSize = '60%',
  chatOpen = true,
  bottomOpen = false,
  editorSlot,
  chatSlot,
  bottomSlot,
  onChatSizeChange,
  onBottomSizeChange,
  onSizesCommit,
  className,
}: BsCodeWorkspaceIdeMainRegionProps) {
  const t = useCwText()

  const editorPane = (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      {editorSlot}
    </div>
  )

  const bottomPane = (
    <div className="flex h-full min-h-0 flex-1 flex-col border-t border-[var(--border-color)] bg-[var(--bg-color-secondarycontainer)]">
      {bottomSlot ?? (
        <div className="flex h-full items-center justify-center px-3 text-xs text-[var(--text-color-placeholder)]">
          {t('codeWorkspace.mainRegion.bottomPlaceholder')}
        </div>
      )}
    </div>
  )

  const bottomSplit = (
    <CwSplit
      className="min-h-0 min-w-0 flex-1"
      direction="vertical"
      firstSize={bottomSize}
      firstMinSize="8rem"
      firstMaxSize="85%"
      secondMinSize="6rem"
      dividerHitPx={5}
      onFirstSizeChange={(value) => onBottomSizeChange?.(String(value))}
      onDragEnd={() => onSizesCommit?.()}
      firstSlot={editorPane}
      secondSlot={bottomPane}
    />
  )

  if (chatOpen) {
    return (
      <CwSplit
        className={['min-h-0 min-w-0 flex-1', className].filter(Boolean).join(' ')}
        direction="horizontal"
        firstSize={chatSize}
        firstMinSize="16rem"
        firstMaxSize="85%"
        secondMinSize="16rem"
        dividerHitPx={5}
        onFirstSizeChange={(value) => onChatSizeChange?.(String(value))}
        onDragEnd={() => onSizesCommit?.()}
        firstSlot={
          <div className="flex h-full min-h-0 min-w-0 flex-col bg-[var(--bg-color-secondarycontainer)]">
            {bottomOpen ? (
              bottomSplit
            ) : (
              <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
                {editorSlot}
              </div>
            )}
          </div>
        }
        secondSlot={
          <div className="flex h-full min-h-0 min-w-0 flex-col border-l border-[var(--border-color)] bg-[var(--bg-color-container)]">
            {chatSlot}
          </div>
        }
      />
    )
  }

  return (
    <div
      className={[
        'flex h-full min-h-0 min-w-0 flex-1 flex-col bg-[var(--bg-color-secondarycontainer)]',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {bottomOpen ? (
        bottomSplit
      ) : (
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          {editorSlot}
        </div>
      )}
    </div>
  )
}