import { useMemo, useState } from 'react'
import { CwButton } from '../CwButton'
import { CwEmptyState } from '../CwEmptyState'
import { CwIcon } from '../CwIcon'
import { CwLoading } from '../CwLoading'
import { CW_NAV_BAR_ICON_BUTTON_CLASS, CwNavBar } from '../CwNavBar'
import { useCommonText } from '../../i18n/domains/common'
import type { FridaStoreCatalogItem, FridaStorePageDeps } from './types'

export interface PageFridaStoreViewProps {
  deps: FridaStorePageDeps
  supported: boolean
  catalog?: FridaStoreCatalogItem[]
  loading?: boolean
  error?: string
  /** 正在执行操作的 module_key，用于按钮置灰 */
  busyKey?: string
  authed?: boolean
  isInstalled: (moduleKey: string) => boolean
  isEnabled: (moduleKey: string) => boolean
}

/** Frida 模块商店页：目录浏览、分类筛选与安装 / 启停操作 */
export default function PageFridaStoreView({
  deps,
  supported,
  catalog = [],
  loading = false,
  error = '',
  busyKey = '',
  authed = false,
  isInstalled,
  isEnabled,
}: PageFridaStoreViewProps) {
  const t = useCommonText()

  /** 分类筛选：空串表示全部 */
  const [activeCategory, setActiveCategory] = useState('')

  const categories = useMemo(() => {
    const set = new Set<string>()
    for (const item of catalog) {
      const c = String(item.category ?? '').trim()
      if (c) set.add(c)
    }
    return Array.from(set)
  }, [catalog])

  const visibleCatalog = useMemo(() => {
    if (!activeCategory) return catalog
    return catalog.filter((item) => String(item.category ?? '').trim() === activeCategory)
  }, [catalog, activeCategory])

  const hasInstalled = useMemo(
    () => catalog.some((item) => isInstalled(item.module_key)),
    [catalog, isInstalled],
  )

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-[var(--bg-color-container)]">
      <CwNavBar
        appearance="full-width"
        bordered={false}
        title={t('common.fridaStore.title')}
        titleAlign="absolute"
        innerClass="px-1.5"
        texts={{ ariaLabel: t('common.fridaStore.title') }}
        leftSlot={
          <button
            type="button"
            className={CW_NAV_BAR_ICON_BUTTON_CLASS}
            aria-label={t('common.fridaStore.back')}
            onClick={() => deps.goBack()}
          >
            <CwIcon name="common--dir--arrow-left-line" prefix="icon" size={1.25} />
          </button>
        }
      />

      {/* 顶部操作条：本机能力入口 + 刷新 */}
      <div className="flex items-center justify-between gap-2 border-b border-[var(--border-color)] px-4 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg bg-[var(--brand-color-6)] px-2.5 py-1.5 text-xs text-white"
            onClick={() => deps.openStoreSite()}
          >
            <CwIcon name="common--action--more-line" prefix="icon" size={1} />
            {t('common.fridaStore.openSite')}
          </button>
          <button
            type="button"
            className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-[var(--border-color)] bg-transparent px-2.5 py-1.5 text-xs text-[var(--text-color-primary)] hover:bg-[var(--bg-color-component-hover)]"
            onClick={() => deps.openSystemSettings()}
          >
            <CwIcon name="common--nav--settings-line" prefix="icon" size={1} />
            {t('common.fridaStore.systemSettings')}
          </button>
          <span className="min-w-0 truncate text-xs text-[var(--text-color-placeholder)]">
            {authed ? t('common.fridaStore.authed') : t('common.fridaStore.unauthed')}
          </span>
        </div>
        <button
          type="button"
          className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-[var(--border-color)] bg-transparent px-2.5 py-1.5 text-xs text-[var(--text-color-primary)] hover:bg-[var(--bg-color-component-hover)]"
          disabled={loading}
          onClick={() => deps.refresh()}
        >
          <CwIcon name="common--action--refresh-line" prefix="icon" size={1} />
          {t('common.action.refresh')}
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {/* 非 Electron 环境：降级为提示文案，不报错 */}
        {!supported ? (
          <div className="flex flex-col items-center gap-3 px-6 py-12 text-center text-[var(--text-color-secondary)]">
            <CwIcon
              name="common--status--info-line"
              className="text-3xl text-[var(--warning-color-6)]"
            />
            <p className="m-0">{t('common.fridaStore.unsupported')}</p>
            <p className="m-0 text-xs text-[var(--text-color-placeholder)]">
              {t('common.fridaStore.unsupportedHint')}
            </p>
          </div>
        ) : loading && !catalog.length ? (
          <CwLoading className="py-12" />
        ) : error && !catalog.length ? (
          <div className="flex flex-col items-center gap-3 px-6 py-12 text-center text-[var(--text-color-secondary)]">
            <CwIcon
              name="common--status--info-line"
              className="text-3xl text-[var(--error-color-6)]"
            />
            <p className="m-0 text-[var(--error-color-6)]">{error}</p>
            <button
              type="button"
              className="text-sm text-[var(--brand-color-6)]"
              onClick={() => deps.refresh()}
            >
              {t('common.fridaStore.reload')}
            </button>
          </div>
        ) : !visibleCatalog.length ? (
          <CwEmptyState
            size="medium"
            className="py-12"
            texts={{ defaultMessage: t('common.fridaStore.empty') }}
          />
        ) : (
          <>
            {/* 分类筛选 */}
            {categories.length ? (
              <div className="flex flex-wrap items-center gap-2 px-4 py-2">
                <button
                  type="button"
                  className={[
                    'cursor-pointer rounded-lg border border-[var(--border-color)] px-2.5 py-1 text-xs',
                    activeCategory === ''
                      ? 'bg-[var(--brand-color-6)] text-white'
                      : 'bg-transparent text-[var(--text-color-secondary)] hover:bg-[var(--bg-color-component-hover)]',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  onClick={() => setActiveCategory('')}
                >
                  {t('common.fridaStore.allCategories')}
                </button>
                {categories.map((category) => (
                  <button
                    key={category}
                    type="button"
                    className={[
                      'cursor-pointer rounded-lg border border-[var(--border-color)] px-2.5 py-1 text-xs',
                      activeCategory === category
                        ? 'bg-[var(--brand-color-6)] text-white'
                        : 'bg-transparent text-[var(--text-color-secondary)] hover:bg-[var(--bg-color-component-hover)]',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    onClick={() => setActiveCategory(category)}
                  >
                    {category}
                  </button>
                ))}
              </div>
            ) : null}

            {/* 错误提示（加载成功但操作失败时） */}
            {error ? (
              <p className="m-0 px-4 pt-2 text-xs text-[var(--error-color-6)]">{error}</p>
            ) : null}

            {/* 目录卡片列表 */}
            <div className="flex flex-wrap gap-3 px-4 py-3">
              {visibleCatalog.map((item) => (
                <div
                  key={item.module_key}
                  className="flex w-full flex-col gap-2 rounded-xl border border-[var(--border-color)] bg-[var(--bg-color-component)] p-3"
                >
                  <div className="flex items-start gap-3">
                    {item.icon_url ? (
                      <img
                        src={item.icon_url}
                        alt={item.title}
                        className="h-10 w-10 shrink-0 rounded-lg object-cover"
                      />
                    ) : (
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-color-container)]">
                        <CwIcon
                          name="common--nav--file-line"
                          prefix="icon"
                          className="text-[var(--text-color-placeholder)]"
                        />
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="m-0 truncate text-sm font-medium text-[var(--text-color-primary)]">
                          {item.title}
                        </p>
                        {item.category ? (
                          <span className="shrink-0 rounded-md bg-[var(--bg-color-container)] px-1.5 py-0.5 text-xs text-[var(--text-color-secondary)]">
                            {item.category}
                          </span>
                        ) : null}
                        {item.featured ? (
                          <span className="shrink-0 rounded-md bg-[var(--brand-color-6)] px-1.5 py-0.5 text-xs text-white">
                            {t('common.fridaStore.featured')}
                          </span>
                        ) : null}
                      </div>
                      {item.subtitle ? (
                        <p className="m-0 mt-1 truncate text-xs text-[var(--text-color-secondary)]">
                          {item.subtitle}
                        </p>
                      ) : null}
                      <p className="m-0 mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--text-color-placeholder)]">
                        {item.author ? <span>{item.author}</span> : null}
                        {item.version ? <span>v{item.version}</span> : null}
                        {item.target_process ? (
                          <span>
                            {t('common.fridaStore.targetProcess', {
                              name: item.target_process,
                            })}
                          </span>
                        ) : null}
                      </p>
                    </div>
                  </div>

                  {item.description ? (
                    <p className="m-0 line-clamp-2 text-xs leading-snug text-[var(--text-color-secondary)]">
                      {item.description}
                    </p>
                  ) : null}

                  <div className="flex flex-wrap items-center gap-2">
                    {!isInstalled(item.module_key) ? (
                      <CwButton
                        size="small"
                        type="primary"
                        variant="outline"
                        loading={busyKey === item.module_key}
                        disabled={Boolean(busyKey)}
                        onClick={() => deps.install(item.module_key)}
                      >
                        {t('common.fridaStore.install')}
                      </CwButton>
                    ) : (
                      <>
                        {!isEnabled(item.module_key) ? (
                          <CwButton
                            size="small"
                            type="primary"
                            variant="outline"
                            loading={busyKey === item.module_key}
                            disabled={Boolean(busyKey)}
                            onClick={() => deps.enable(item.module_key)}
                          >
                            {t('common.fridaStore.enable')}
                          </CwButton>
                        ) : (
                          <CwButton
                            size="small"
                            variant="outline"
                            loading={busyKey === item.module_key}
                            disabled={Boolean(busyKey)}
                            onClick={() => deps.disable(item.module_key)}
                          >
                            {t('common.fridaStore.disable')}
                          </CwButton>
                        )}
                        <CwButton
                          size="small"
                          type="danger"
                          variant="outline"
                          loading={busyKey === item.module_key}
                          disabled={Boolean(busyKey)}
                          onClick={() => deps.uninstall(item.module_key)}
                        >
                          {t('common.fridaStore.uninstall')}
                        </CwButton>
                      </>
                    )}
                    {isInstalled(item.module_key) ? (
                      <span
                        className={[
                          'text-xs',
                          isEnabled(item.module_key)
                            ? 'text-[var(--brand-color-6)]'
                            : 'text-[var(--text-color-placeholder)]',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                      >
                        {isEnabled(item.module_key)
                          ? t('common.fridaStore.enabled')
                          : t('common.fridaStore.installedDisabled')}
                      </span>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>

            {!hasInstalled ? (
              <p className="m-0 px-4 pb-4 text-xs text-[var(--text-color-placeholder)]">
                {t('common.fridaStore.installHint')}
              </p>
            ) : null}
          </>
        )}
      </div>
    </div>
  )
}