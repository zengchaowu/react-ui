import { lazy, Suspense } from 'react'
import CwButton from '../CwButton/CwButton'
import CwIcon from '../CwIcon/CwIcon'
import type { BsCodeWorkspaceRoomLayoutProps } from './types'
import { useCodeWorkspaceText as useCwText } from '../../i18n/domains/codeWorkspace'

/** 3D 场景按需加载（对齐 Vue `defineAsyncComponent`），避免 three 进主包 */
const ProjectRoomThree = lazy(
  () => import('../BsCodeWorkspaceProjectRoomThree/BsCodeWorkspaceProjectRoomThree'),
)

/** 房间布局根：3D 房间铺满 + 右上 IDE 入口 + 左下聊天入口 */
export default function BsCodeWorkspaceRoomLayout({
  accentColor,
  members,
  chatPopupOpen,
  viewerUserSub,
  onOpenIde,
  onOpenChat,
}: BsCodeWorkspaceRoomLayoutProps) {
  const t = useCwText()

  return (
    <div className="relative isolate min-h-0 flex-1 overflow-hidden">
      <Suspense fallback={null}>
        <ProjectRoomThree
          className="absolute inset-0 z-[var(--z-index-base)]"
          accentColor={accentColor}
          members={members}
          viewerUserSub={viewerUserSub}
        />
      </Suspense>

      <div className="pointer-events-none absolute inset-x-0 top-0 z-[var(--z-index-scene-overlay)] flex items-start justify-end gap-2 p-3 md:p-4">
        <div className="pointer-events-auto flex shrink-0 items-center gap-2">
          <CwButton
            type="default"
            size="small"
            className="!border-white/40 !bg-white/85 !shadow-sm backdrop-blur-sm"
            texts={{ label: 'IDE' }}
            onClick={() => onOpenIde?.()}
          />
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[var(--z-index-scene-overlay)] flex items-end p-3 md:p-4">
        <button
          type="button"
          className={[
            'pointer-events-auto inline-flex h-12 w-12 items-center justify-center rounded-full border-0 bg-black/20 text-white shadow-none outline-none ring-0 backdrop-blur-sm transition-colors [-webkit-tap-highlight-color:transparent] hover:bg-black/30 active:bg-black/40 focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0',
            chatPopupOpen ? 'bg-black/40' : '',
          ]
            .filter(Boolean)
            .join(' ')}
          aria-label={t('codeWorkspace.roomLayout.chat')}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation()
            onOpenChat?.()
          }}
        >
          <CwIcon
            name="chat--session--chat-bubble-filled"
            size={1.5}
            className="text-white"
          />
        </button>
      </div>
    </div>
  )
}