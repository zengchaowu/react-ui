import { useCallback, useEffect, useState } from 'react'
import { detectPerfTier } from '@zengchaowu/shared/functions/performance/detectPerfTier'
import type { CodeWorkspacePerfTier } from '@zengchaowu/shared/functions/codeWorkspace/visualTypes'

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'

function currentTier(): CodeWorkspacePerfTier {
  if (typeof window === 'undefined') return 'static'

  const prefersReducedMotion = window.matchMedia(REDUCED_MOTION_QUERY).matches
  const isMobile =
    window.matchMedia('(max-width: 767px)').matches ||
    /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)

  return detectPerfTier({
    prefersReducedMotion,
    isMobile,
    hardwareConcurrency: navigator.hardwareConcurrency,
    deviceMemory: (navigator as Navigator & { deviceMemory?: number }).deviceMemory,
  })
}

/** 代码工作区俯视图性能分级；跟随系统「减少动效」偏好刷新。 */
export function useCodeWorkspacePerfTier() {
  const [tier, setTier] = useState<CodeWorkspacePerfTier>('static')

  useEffect(() => {
    const motionQuery =
      typeof window !== 'undefined' ? window.matchMedia(REDUCED_MOTION_QUERY) : null

    const refresh = () => {
      setTier(currentTier())
    }

    refresh()
    motionQuery?.addEventListener('change', refresh)
    return () => motionQuery?.removeEventListener('change', refresh)
  }, [])

  const enableDoorMotion = useCallback(() => tier !== 'static', [tier])

  return {
    tier,
    enableDoorMotion,
  }
}