import { Component } from 'react'
import type { ErrorInfo, ReactNode } from 'react'
import { captureObservabilityException } from '../../chatKit/lib/observability/index'
import type {
  CwChatObservabilityBoundaryProps,
  CwChatObservabilityBoundaryTexts,
} from './types'
import { useCommonChatShellText as useCwText } from '../../i18n/domains/commonChatShell'

interface BoundaryInnerProps {
  texts: CwChatObservabilityBoundaryTexts
  children?: ReactNode
}

interface BoundaryInnerState {
  fatalError: Error | null
}

function reloadApp() {
  if (typeof window !== 'undefined') {
    window.location.reload()
  }
}

/** React 错误边界必须用类组件：捕获后上报并展示兜底面板 */
class ObservabilityBoundaryInner extends Component<
  BoundaryInnerProps,
  BoundaryInnerState
> {
  state: BoundaryInnerState = { fatalError: null }

  static getDerivedStateFromError(error: Error): BoundaryInnerState {
    return { fatalError: error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    captureObservabilityException(
      error,
      {
        source: 'react.componentDidCatch',
        info: info.componentStack ?? '',
        component: info.componentStack?.split('\n')[1]?.trim() ?? undefined,
      },
      'unhandled',
    )
  }

  render() {
    const { fatalError } = this.state
    const { texts, children } = this.props
    if (!fatalError) return children

    return (
      <div className="flex min-h-full flex-col items-center justify-center gap-3 p-6 text-center text-[var(--text-color-primary)] bg-[var(--bg-color-container)]">
        <p className="m-0 text-lg font-semibold">{texts.title}</p>
        <p className="m-0 max-w-[22.5rem] text-sm leading-normal text-[var(--text-color-secondary)]">
          {texts.description}
        </p>
        {fatalError.message ? (
          <p className="m-0 max-w-[26.25rem] break-words text-xs leading-snug text-[var(--text-color-placeholder)]">
            {fatalError.message}
          </p>
        ) : null}
        <button
          type="button"
          className="mt-2 cursor-pointer rounded-lg border-none bg-[var(--brand-color-6)] px-5 py-2 text-sm text-white"
          onClick={reloadApp}
        >
          {texts.reload}
        </button>
      </div>
    )
  }
}

/** 页面级错误边界：等价 Vue `onErrorCaptured` + 兜底 UI */
export default function CwChatObservabilityBoundary({
  children,
}: CwChatObservabilityBoundaryProps) {
  const t = useCwText()

  return (
    <ObservabilityBoundaryInner
      texts={{
        title: t('commonChatShell.observability.title'),
        description: t('commonChatShell.observability.description'),
        reload: t('commonChatShell.observability.reload'),
      }}
    >
      {children}
    </ObservabilityBoundaryInner>
  )
}