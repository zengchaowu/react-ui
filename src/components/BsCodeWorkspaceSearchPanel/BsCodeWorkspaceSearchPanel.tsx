import { useEffect, useRef } from 'react'
import CwInput from '../CwInput/CwInput'
import type { CwInputHandle } from '../CwInput/types'
import CwLoading from '../CwLoading/CwLoading'
import type {
  BsCodeWorkspaceSearchHit,
  BsCodeWorkspaceSearchPanelProps,
} from './types'
import { useCodeWorkspaceText as useCwText } from '../../i18n/domains/codeWorkspace'

/** 仓库搜索面板：关键词 / glob + 结果列表 */
export default function BsCodeWorkspaceSearchPanel({
  query,
  glob,
  searching,
  searchedOnce,
  error,
  hits,
  truncated,
  hitCount,
  focusToken,
  hideTitle,
  onQueryChange,
  onGlobChange,
  onSearch,
  onOpenHit,
}: BsCodeWorkspaceSearchPanelProps) {
  const t = useCwText()

  const queryInputRef = useRef<CwInputHandle | null>(null)
  /** 对齐 Vue `watch(focusToken)`：挂载首帧不聚焦，仅 token 变化时聚焦 */
  const focusTokenMountedRef = useRef(false)

  useEffect(() => {
    if (!focusTokenMountedRef.current) {
      focusTokenMountedRef.current = true
      return
    }
    queryInputRef.current?.focus?.()
  }, [focusToken])

  const onEnterKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Enter') return
    event.preventDefault()
    onSearch?.()
  }

  return (
    <aside className="flex h-full min-h-0 min-w-0 flex-col bg-[var(--bg-color-secondarycontainer)]">
      {!hideTitle ? (
        <div className="flex shrink-0 items-center justify-between gap-1 px-2 py-2">
          <span className="[font-size:var(--font-size-caption)] font-semibold text-[var(--text-color-secondary)]">
            {t('codeWorkspace.search.title')}
          </span>
        </div>
      ) : null}
      <div className="flex flex-col gap-2 px-2 pb-2">
        <CwInput
          ref={queryInputRef}
          value={query}
          size="small"
          clearable
          placeholder={t('codeWorkspace.search.queryPlaceholder')}
          aria-label={t('codeWorkspace.search.queryLabel')}
          onChange={(value) => onQueryChange?.(String(value ?? ''))}
          onKeyDown={onEnterKeyDown}
        />
        <CwInput
          value={glob}
          size="small"
          clearable
          placeholder={t('codeWorkspace.search.globPlaceholder')}
          aria-label={t('codeWorkspace.search.globLabel')}
          onChange={(value) => onGlobChange?.(String(value ?? ''))}
          onKeyDown={onEnterKeyDown}
        />
        <button
          type="button"
          className="inline-flex h-8 items-center justify-center rounded-md border-0 bg-[var(--brand-color-6)] px-2 text-xs font-medium text-white outline-none hover:opacity-90 focus-visible:ring-2 focus-visible:ring-[var(--brand-color-6)] disabled:opacity-50"
          disabled={searching || !query.trim()}
          onClick={() => onSearch?.()}
        >
          {searching
            ? t('codeWorkspace.search.searching')
            : t('codeWorkspace.search.submit')}
        </button>
        <p className="m-0 text-xs leading-snug text-[var(--text-color-placeholder)]">
          {t('codeWorkspace.search.scopeHint')}
        </p>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-1 pb-2">
        {searching ? (
          <div className="flex justify-center py-8">
            <CwLoading type="spinner" size="small" />
          </div>
        ) : error ? (
          <p className="px-2 py-3 text-xs text-[var(--error-color-6)]">{error}</p>
        ) : searchedOnce ? (
          hits.length === 0 ? (
            <p className="px-2 py-4 text-center text-xs text-[var(--text-color-secondary)]">
              {t('codeWorkspace.search.empty')}
            </p>
          ) : (
            <>
              <p className="mb-1 px-2 text-xs text-[var(--text-color-secondary)]">
                {t('codeWorkspace.search.hitCount', { count: hitCount })}
                {truncated ? t('codeWorkspace.search.truncated') : ''}
              </p>
              <ul className="m-0 list-none space-y-1 p-0">
                {hits.map((hit, idx) => (
                  <li key={`${hit.path}:${hit.line}:${idx}`}>
                    <button
                      type="button"
                      className="flex w-full flex-col gap-0.5 rounded-md border-0 bg-transparent px-2 py-1.5 text-left outline-none hover:bg-[var(--bg-color-component-hover)] focus-visible:ring-1 focus-visible:ring-[var(--brand-color-6)]"
                      onClick={() => onOpenHit?.(hit)}
                    >
                      <span
                        className="truncate text-xs font-medium text-[var(--text-color-primary)]"
                        title={hit.path}
                      >
                        {hit.path}
                        <span className="font-normal text-[var(--text-color-secondary)]">
                          :{hit.line}
                        </span>
                      </span>
                      <span className="line-clamp-2 font-mono text-xs leading-snug text-[var(--text-color-secondary)]">
                        {hit.preview}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )
        ) : (
          <p className="px-2 py-4 text-center text-xs text-[var(--text-color-secondary)]">
            {t('codeWorkspace.search.idleHint')}
          </p>
        )}
      </div>
    </aside>
  )
}