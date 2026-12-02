import { useEffect, useState } from 'react'
import { BELOW_MD_MEDIA_QUERY } from '@zengchaowu/shared/functions/browser/isBelowMdViewport'

/**
 * 窄视口检测（matchMedia，767px 与 ChatLayout `isBelowMd` 一致）。
 * 用于 teleport / 独立 createApp 的 Dialog 等无法读取 ChatLayout 上下文的场景。
 */
export function useChatLayoutBelowMdMedia() {
  const [isBelowMd, setIsBelowMd] = useState(
    typeof window !== 'undefined'
      ? window.matchMedia(BELOW_MD_MEDIA_QUERY).matches
      : false,
  )

  useEffect(() => {
    const mq = window.matchMedia(BELOW_MD_MEDIA_QUERY)
    const onChange = () => setIsBelowMd(mq.matches)
    onChange()
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  return { isBelowMd }
}