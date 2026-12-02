import { useEffect, useMemo, useState } from 'react'
import CwButton from '../CwButton/CwButton'
import CwDiv from '../CwDiv/CwDiv'
import CwInput from '../CwInput/CwInput'
import CwSwitch from '../CwSwitch/CwSwitch'
import {
  clampEditorFontSize,
  type CodeWorkspaceEditorPrefs,
} from '@zengchaowu/shared/functions/codeWorkspace/editorPrefs'
import {
  CODE_WORKSPACE_SETTINGS_CATEGORIES,
  filterCodeWorkspaceSettingsCatalog,
  type CodeWorkspaceSettingsCategoryId,
  type CodeWorkspaceSettingsItem,
} from '@zengchaowu/shared/functions/codeWorkspace/settingsCatalog'
import type { BsCodeWorkspaceSettingsEditorProps } from './types'
import { useCodeWorkspaceText as useCwText } from '../../i18n/domains/codeWorkspace'

/** 工作区设置编辑器：搜索 + 分类导航 + 设置项表单 */
export default function BsCodeWorkspaceSettingsEditor({
  prefs,
  onPatchPrefs,
  onOpenConversationSettings,
}: BsCodeWorkspaceSettingsEditorProps) {
  const t = useCwText()

  const [searchQuery, setSearchQuery] = useState('')
  const [activeCategory, setActiveCategory] =
    useState<CodeWorkspaceSettingsCategoryId>('editor')

  const filteredItems = useMemo(
    () => filterCodeWorkspaceSettingsCatalog(searchQuery),
    [searchQuery],
  )

  const visibleCategories = useMemo(() => {
    const present = new Set(filteredItems.map((i) => i.category))
    return CODE_WORKSPACE_SETTINGS_CATEGORIES.filter((c) => present.has(c.id))
  }, [filteredItems])

  const groupedItems = useMemo(() => {
    const q = searchQuery.trim()
    const cats = q
      ? visibleCategories
      : CODE_WORKSPACE_SETTINGS_CATEGORIES.filter(
          (c) => c.id === activeCategory,
        )
    return cats
      .map((cat) => ({
        ...cat,
        items: filteredItems.filter((i) => i.category === cat.id),
      }))
      .filter((g) => g.items.length > 0)
  }, [searchQuery, visibleCategories, filteredItems, activeCategory])

  /** 等价 Vue `watch(visibleCategories)`：当前分类被过滤掉时切到首个可见分类 */
  useEffect(() => {
    if (visibleCategories.length === 0) return
    setActiveCategory((current) =>
      visibleCategories.some((c) => c.id === current)
        ? current
        : visibleCategories[0]!.id,
    )
  }, [visibleCategories])

  const onSelectCategory = (id: CodeWorkspaceSettingsCategoryId) => {
    setActiveCategory(id)
    setSearchQuery('')
  }

  const switchValue = (item: CodeWorkspaceSettingsItem): boolean => {
    if (item.control.type !== 'switch') return false
    return Boolean(prefs[item.control.prefsKey])
  }

  const setSwitch = (item: CodeWorkspaceSettingsItem, value: boolean) => {
    if (item.control.type !== 'switch') return
    onPatchPrefs?.({
      [item.control.prefsKey]: value,
    } as Partial<CodeWorkspaceEditorPrefs>)
  }

  const numberDisplayValue = (item: CodeWorkspaceSettingsItem): number => {
    if (item.control.type !== 'number') return 0
    const key = item.control.prefsKey
    if (key === 'autoSaveDelayMs') {
      return Math.round(prefs.autoSaveDelayMs / 1000)
    }
    return prefs.fontSize
  }

  const setNumber = (item: CodeWorkspaceSettingsItem, raw: number) => {
    if (item.control.type !== 'number') return
    const n = Number(raw)
    if (!Number.isFinite(n)) return
    if (item.control.prefsKey === 'autoSaveDelayMs') {
      onPatchPrefs?.({ autoSaveDelayMs: Math.round(n * 1000) })
      return
    }
    onPatchPrefs?.({ fontSize: clampEditorFontSize(n) })
  }

  const isAutoSaveDelayRow = (item: CodeWorkspaceSettingsItem): boolean =>
    item.control.type === 'number' && item.control.prefsKey === 'autoSaveDelayMs'

  const onAction = (item: CodeWorkspaceSettingsItem) => {
    if (item.control.type !== 'action') return
    if (item.control.actionId === 'openConversationSettings') {
      onOpenConversationSettings?.()
    }
  }

  return (
    <div
      className="flex h-full min-h-0 min-w-0 flex-col bg-[var(--bg-color-container)]"
      role="region"
      aria-label={t('codeWorkspace.settings.regionLabel')}
    >
      <div className="shrink-0 border-b border-[var(--border-color)] px-4 py-3">
        <CwInput
          value={searchQuery}
          onChange={(value) => setSearchQuery(value)}
          clearable
          size="small"
          placeholder={t('codeWorkspace.settings.searchPlaceholder')}
          aria-label={t('codeWorkspace.settings.searchLabel')}
        />
      </div>

      <div className="flex min-h-0 min-w-0 flex-1">
        <nav
          className="flex w-44 shrink-0 flex-col gap-0.5 border-r border-[var(--border-color)] bg-[var(--bg-color-secondarycontainer)] p-2"
          aria-label={t('codeWorkspace.settings.categoriesLabel')}
        >
          {CODE_WORKSPACE_SETTINGS_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              className={[
                'rounded px-2.5 py-1.5 text-left text-sm transition-colors',
                !searchQuery.trim() && activeCategory === cat.id
                  ? 'bg-[var(--bg-color-container)] font-medium text-[var(--text-color-primary)]'
                  : 'text-[var(--text-color-secondary)] hover:bg-[var(--bg-color-container)]/70 hover:text-[var(--text-color-primary)]',
              ]
                .filter(Boolean)
                .join(' ')}
              onClick={() => onSelectCategory(cat.id)}
            >
              {cat.label}
            </button>
          ))}
        </nav>

        <CwDiv className="min-h-0 min-w-0 flex-1">
          <div className="mx-auto w-full max-w-3xl px-5 py-4">
            {groupedItems.length === 0 ? (
              <div className="py-10 text-center text-sm text-[var(--text-color-secondary)]">
                {t('codeWorkspace.settings.noMatch')}
              </div>
            ) : null}

            {groupedItems.map((group) => (
              <section key={group.id} className="mb-6">
                <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-[var(--text-color-secondary)]">
                  {group.label}
                </h2>

                <div className="flex flex-col gap-3">
                  {group.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-start justify-between gap-4 rounded-md border border-[var(--border-color)] bg-[var(--bg-color-page)] px-3.5 py-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium text-[var(--text-color-primary)]">
                          {item.title}
                        </div>
                        <div className="mt-0.5 text-xs leading-snug text-[var(--text-color-secondary)]">
                          {item.description}
                        </div>
                        <div className="mt-1 font-mono text-xs text-[var(--text-color-placeholder)]">
                          {item.id}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center pt-0.5">
                        {item.control.type === 'switch' ? (
                          <CwSwitch
                            value={switchValue(item)}
                            size="small"
                            onChange={(value) => setSwitch(item, value)}
                          />
                        ) : item.control.type === 'number' ? (
                          <div
                            className={[
                              'flex items-center gap-1.5',
                              isAutoSaveDelayRow(item) && !prefs.autoSaveEnabled
                                ? 'opacity-40'
                                : '',
                            ]
                              .filter(Boolean)
                              .join(' ')}
                          >
                            <input
                              value={numberDisplayValue(item)}
                              type="number"
                              min={item.control.min}
                              max={item.control.max}
                              step={item.control.step}
                              disabled={
                                isAutoSaveDelayRow(item) && !prefs.autoSaveEnabled
                              }
                              className="h-7 w-14 rounded border border-[var(--border-color)] bg-[var(--bg-color-container)] px-1.5 text-center text-xs text-[var(--text-color-primary)] outline-none focus:border-[var(--brand-color)] disabled:cursor-not-allowed"
                              aria-label={item.title}
                              onChange={(event) =>
                                setNumber(item, Number(event.target.value))
                              }
                            />
                            {item.control.unit ? (
                              <span className="text-xs text-[var(--text-color-secondary)]">
                                {item.control.unit}
                              </span>
                            ) : null}
                          </div>
                        ) : item.control.type === 'action' ? (
                          <CwButton
                            type="default"
                            size="small"
                            variant="outline"
                            texts={{ label: t('codeWorkspace.settings.open') }}
                            onClick={() => onAction(item)}
                          />
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </CwDiv>
      </div>
    </div>
  )
}