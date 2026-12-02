import { useMemo, useRef } from 'react'
import { useProjectRoomThree } from '../../utils/projectRoom/useProjectRoomThree'
import type { BsCodeWorkspaceProjectRoomThreeProps } from './types'
import { useCodeWorkspaceText as useCwText } from '../../i18n/domains/codeWorkspace'

/** 项目虚拟房间：three.js 办公室场景 + 成员 3D 形象 */
export default function BsCodeWorkspaceProjectRoomThree({
  members: membersProp,
  viewerUserSub,
  className,
}: BsCodeWorkspaceProjectRoomThreeProps) {
  const t = useCwText()

  const hostRef = useRef<HTMLDivElement | null>(null)
  const members = useMemo(() => membersProp ?? [], [membersProp])
  const myUserId = viewerUserSub

  const { errorText } = useProjectRoomThree({
    containerRef: hostRef,
    members,
    myUserId,
  })

  return (
    <div
      className={[
        'project-room-three relative h-full w-full overflow-hidden bg-[var(--bg-color-page)]',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      role="application"
      aria-label={t('codeWorkspace.projectRoom.ariaLabel')}
    >
      <div
        ref={hostRef}
        className="absolute inset-0 z-[var(--z-index-base)] h-full w-full"
      />
      {errorText ? (
        <p className="absolute inset-0 z-[var(--z-index-above)] flex items-center justify-center px-4 text-center text-sm text-red-700">
          {errorText}
        </p>
      ) : null}
      <p className="pointer-events-none absolute bottom-4 left-1/2 z-[var(--z-index-above)] -translate-x-1/2 rounded-full bg-black/25 px-3 py-1 text-xs text-white/90 backdrop-blur-sm">
        {t('codeWorkspace.projectRoom.hint')}
      </p>
    </div>
  )
}