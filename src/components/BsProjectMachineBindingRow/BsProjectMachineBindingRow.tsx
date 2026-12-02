import { useEffect, useRef } from 'react'
import { CwTooltip } from '../CwTooltip'
import { useCodeWorkspaceText } from '../../i18n/domains/codeWorkspace'
import type { BsProjectMachineBindingRowBinding } from './types'

export interface BsProjectMachineBindingRowProps {
  binding: BsProjectMachineBindingRowBinding
  /** 路径是否已被截断（截断时用 Tooltip 展示完整路径） */
  pathTruncated?: boolean
  /** 路径元素引用回调（对应 vue 的 pathEl 事件），宿主用于测量是否截断 */
  onPathEl?: (machineId: string, el: HTMLElement | null) => void
}

/** 机器绑定行：机器名 + 本地路径，截断时 Tooltip 展示完整路径 */
export default function BsProjectMachineBindingRow({
  binding,
  pathTruncated = false,
  onPathEl,
}: BsProjectMachineBindingRowProps) {
  const t = useCodeWorkspaceText()

  const machineLabel = binding.machineLabel?.trim()
  const displayName = machineLabel || binding.machineId.slice(0, 8)

  const pathRef = useRef<HTMLParagraphElement | null>(null)
  /** 用 ref 持有最新回调，避免宿主传内联函数时重复派发 pathEl */
  const onPathElRef = useRef(onPathEl)
  onPathElRef.current = onPathEl

  useEffect(() => {
    onPathElRef.current?.(binding.machineId, pathRef.current)
    return () => onPathElRef.current?.(binding.machineId, null)
  }, [binding.machineId, pathTruncated])

  return (
    <li
      className={[
        'min-w-0',
        binding.isViewerMachine
          ? 'rounded-md bg-[var(--bg-color-page)] px-1.5 py-1'
          : 'py-0.5',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="min-w-0">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="min-w-0 truncate text-sm font-medium text-[var(--text-color-primary)]">
            {displayName}
          </span>
          {binding.isViewerMachine ? (
            <span className="shrink-0 rounded px-1 py-px text-xs leading-none text-[var(--brand-color-6)] ring-1 ring-[color-mix(in_srgb,var(--brand-color-6)_35%,transparent)]">
              {t('codeWorkspace.machineBinding.local')}
            </span>
          ) : null}
        </div>

        {pathTruncated ? (
          <CwTooltip
            placement="top"
            trigger="hover"
            content={binding.localRootPath}
            triggerSlot={
              <p
                ref={pathRef}
                className="m-0 mt-0.5 min-w-0 truncate text-xs text-[var(--text-color-secondary)]"
              >
                {binding.localRootPath}
              </p>
            }
          />
        ) : (
          <p
            ref={pathRef}
            className="m-0 mt-0.5 min-w-0 truncate text-xs text-[var(--text-color-secondary)]"
          >
            {binding.localRootPath}
          </p>
        )}
      </div>
    </li>
  )
}