import type { CSSProperties, ReactNode, Ref } from 'react'
import CwDiv from '../CwDiv/CwDiv'
import type { CwDivHandle } from '../CwDiv/CwDiv'
import CwLoading from '../CwLoading/CwLoading'
import CwEmptyState from '../CwEmptyState/CwEmptyState'
import type { CwDataTableStyles } from '@zengchaowu/ui-shared/components/CwDataTable/types'
import { dataTableBodyCwDivContentClass } from '@zengchaowu/ui-shared/components/CwDataTable/styles'

export interface CwDataTableBodyPanelProps {
  bodyShellClass: string
  cwDivRootClass: string
  bodyCwDivViewportClass: string
  styles: CwDataTableStyles
  loading: boolean
  empty: boolean
  emptyText: string
  loadingText: string
  persistScrollbar?: boolean
  /** 折叠表体：折叠壳放在表头之后，折叠时表头仍需可见 */
  collapsible?: boolean
  bodyExpanded?: boolean
  /** 表头高度（px）：空态 / loading 遮罩只覆盖表头以下 */
  headerHeight?: number
  cwDivRef?: Ref<CwDivHandle>
  onScroll?: (event: Event) => void
  header?: ReactNode
  emptySlot?: ReactNode
  loadingSlot?: ReactNode
  children?: ReactNode
}

export function CwDataTableBodyPanel({
  bodyShellClass,
  cwDivRootClass,
  bodyCwDivViewportClass,
  styles,
  loading,
  empty,
  emptyText,
  loadingText,
  persistScrollbar,
  collapsible,
  bodyExpanded,
  headerHeight,
  cwDivRef,
  onScroll,
  header,
  emptySlot,
  loadingSlot,
  children,
}: CwDataTableBodyPanelProps) {
  const collapseShellClass = collapsible
    ? [
        styles.bodyCollapseShell,
        bodyExpanded ? styles.bodyCollapseShellOpen : styles.bodyCollapseShellClosed,
      ]
        .filter(Boolean)
        .join(' ')
    : ''

  /** 仅对 absolute 定位的空态 / loading 生效，content 布局的流式空态不受影响 */
  const overlayStyle: CSSProperties | undefined = headerHeight
    ? { top: `${headerHeight}px` }
    : undefined

  return (
    <div className={bodyShellClass}>
      <CwDiv
        ref={cwDivRef}
        className={cwDivRootClass}
        viewportClass={bodyCwDivViewportClass}
        contentClass={dataTableBodyCwDivContentClass}
        persistScrollbar={persistScrollbar}
        onScroll={(event) => onScroll?.(event.nativeEvent)}
      >
        {header}
        {collapsible ? (
          <div className={collapseShellClass}>
            <div className={styles.bodyCollapseInner}>{children}</div>
          </div>
        ) : (
          children
        )}
      </CwDiv>
      {!loading && empty ? (
        <div className={styles.empty} style={overlayStyle}>
          {emptySlot ?? (
            <CwEmptyState size="small" text={<span>{emptyText}</span>} />
          )}
        </div>
      ) : null}
      {loading ? (
        <div className={styles.loading} style={overlayStyle}>
          {loadingSlot ?? (
            <div className={styles.loadingContent}>
              <CwLoading type="spinner" size="small" />
              <span className={styles.loadingText}>{loadingText}</span>
            </div>
          )}
        </div>
      ) : null}
    </div>
  )
}

export default CwDataTableBodyPanel