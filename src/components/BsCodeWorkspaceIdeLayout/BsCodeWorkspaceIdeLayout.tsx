import BsCodeWorkspaceIdeMainRegion from '../BsCodeWorkspaceIdeMainRegion/BsCodeWorkspaceIdeMainRegion'
import CwSplit from '../CwSplit/CwSplit'
import type { BsCodeWorkspaceIdeLayoutProps } from './types'

/** IDE 布局根：左侧面板可收起，主体交给 `BsCodeWorkspaceIdeMainRegion` */
export default function BsCodeWorkspaceIdeLayout({
  sidebarSize = '16.25rem',
  sidebarOpen = true,
  chatSize = '68%',
  bottomSize = '60%',
  chatOpen = true,
  bottomOpen = false,
  sidebarSlot,
  editorSlot,
  chatSlot,
  bottomSlot,
  onSidebarSizeChange,
  onChatSizeChange,
  onBottomSizeChange,
  onChatOpenChange,
  onBottomOpenChange,
  onSizesCommit,
}: BsCodeWorkspaceIdeLayoutProps) {
  const renderMainRegion = (extraClassName?: string) => (
    <BsCodeWorkspaceIdeMainRegion
      className={extraClassName}
      chatSize={chatSize}
      bottomSize={bottomSize}
      chatOpen={chatOpen}
      bottomOpen={bottomOpen}
      editorSlot={editorSlot}
      chatSlot={chatSlot}
      bottomSlot={bottomSlot}
      onChatSizeChange={onChatSizeChange}
      onBottomSizeChange={onBottomSizeChange}
      onChatOpenChange={onChatOpenChange}
      onBottomOpenChange={onBottomOpenChange}
      onSizesCommit={onSizesCommit}
    />
  )

  if (sidebarOpen) {
    return (
      <CwSplit
        className="min-h-0 min-w-0 flex-1"
        direction="horizontal"
        firstSize={sidebarSize}
        firstMinSize="10rem"
        firstMaxSize="40%"
        secondMinSize="20rem"
        dividerHitPx={5}
        onFirstSizeChange={(value) => onSidebarSizeChange?.(String(value))}
        onDragEnd={() => onSizesCommit?.()}
        firstSlot={
          // 左侧用 page 灰底，避免 container 纯白衬在顶栏图标下
          <div className="flex h-full min-h-0 min-w-0 flex-col bg-[var(--bg-color-page)]">
            {sidebarSlot}
          </div>
        }
        secondSlot={renderMainRegion()}
      />
    )
  }

  return renderMainRegion('min-h-0 min-w-0 flex-1')
}