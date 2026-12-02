import { useMemo } from 'react'
import { CwCell, CwCellGroup } from '../CwCell'
import { CwCheckbox } from '../CwCheckbox'
import { CwDiv } from '../CwDiv'
import { CwIcon } from '../CwIcon'
import { CwNumberInput } from '../CwNumberInput'
import { showSelectSheet } from '../CwSelectSheet/showSelectSheet'
import { tryPushCwNarrowStackPage } from '../CwNarrowStackHost/registry'
import type { AiChatAvailableModel } from '@zengchaowu/shared/types/ai-chat'
import BsAiChatModelSelectPage from '../BsAiChatModelSelectPage/BsAiChatModelSelectPage'
import { useAiChatMainText } from '../../i18n/domains/aiChatMain'

export interface BsAiChatModelSettingsSheetBodyProps {
  models: AiChatAvailableModel[]
  selectedModelId: string | null
  temperature: number
  sending?: boolean
  enabledTools?: string[]
  /** 选中模型（对应 Vue `update:selectedModelId`） */
  onSelectedModelIdChange?: (value: string | null) => void
  /** 更新采样温度（对应 Vue `update:temperature`） */
  onTemperatureChange?: (value: number) => void
  /** 切换模型工具（对应 Vue `toggle-model-tool`） */
  onToggleModelTool?: (key: string) => void
}

/** 模型设置 Sheet 内容：模型选择 + 采样温度 + 模型工具 */
export default function BsAiChatModelSettingsSheetBody({
  models,
  selectedModelId,
  temperature,
  sending = false,
  enabledTools = [],
  onSelectedModelIdChange,
  onTemperatureChange,
  onToggleModelTool,
}: BsAiChatModelSettingsSheetBodyProps) {
  const t = useAiChatMainText()

  const selectedModel = useMemo(
    () => models.find((m) => m.id === selectedModelId) ?? null,
    [models, selectedModelId],
  )

  const selectedModelLabel =
    selectedModel?.display_name?.trim() ||
    t('aiChatMain.modelPicker.placeholder')

  const modelSelectOptions = useMemo(
    () => models.map((m) => ({ value: m.id, label: m.display_name })),
    [models],
  )

  const temperatureRange = useMemo(() => {
    const p = selectedModel?.capabilities?.parameters?.temperature
    if (!p?.enabled) return null
    return { min: p.min, max: p.max, step: 0.1 }
  }, [selectedModel])

  const modelTools = useMemo(() => {
    const raw = selectedModel?.tools
    if (!Array.isArray(raw)) return []
    return raw
      .map((item) => {
        const key = String(item?.key ?? '').trim()
        if (!key) return null
        const label = String(item?.label ?? '').trim() || key
        return { key, label }
      })
      .filter((item): item is { key: string; label: string } => item != null)
  }, [selectedModel])

  function isToolEnabled(key: string) {
    return enabledTools.includes(key)
  }

  async function openModelSelect() {
    if (sending || models.length === 0) return

    const stacked = tryPushCwNarrowStackPage(
      BsAiChatModelSelectPage as unknown as Parameters<
        typeof tryPushCwNarrowStackPage
      >[0],
      {
        models,
        selectedModelId,
        sending,
        onSelectedModelIdChange: (id: string | null) => {
          if (id == null || id === selectedModelId) return
          onSelectedModelIdChange?.(id)
        },
      },
    )
    if (stacked) return

    const result = await showSelectSheet({
      title: t('aiChatMain.modelPicker.placeholder'),
      options: modelSelectOptions,
      value: selectedModelId,
      columns: 1,
      disabled: sending,
    })
    if (result === 'cancel' || result.value == null) return
    const id = String(result.value)
    if (id === selectedModelId) return
    onSelectedModelIdChange?.(id)
  }

  function onTemperatureInput(value: number | string) {
    const n = typeof value === 'string' ? Number(value) : value
    if (Number.isNaN(n)) return
    onTemperatureChange?.(n)
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <CwDiv className="min-h-0 w-full flex-1">
        <CwCellGroup
          appearance="fullWidth"
          className="[&_.cw-cell]:[font-size:var(--font-size-body)]"
        >
          <CwCell
            title={t('aiChatMain.modelSettings.modelField')}
            clickable={!sending && models.length > 0}
            showArrow={false}
            onClick={openModelSelect}
            rightSlot={
              <>
                <span className="min-w-0 truncate leading-snug text-[var(--text-color-secondary)] [font-size:var(--font-size-body)]">
                  {selectedModelLabel}
                </span>
                {!sending && models.length > 0 ? (
                  <CwIcon
                    name="common--dir--arrow-right-line"
                    prefix="icon"
                    size={0.75}
                    className="shrink-0 text-[var(--text-color-placeholder)]"
                  />
                ) : null}
              </>
            }
          />
          {temperatureRange ? (
            <CwCell
              showArrow={false}
              title={t('aiChatMain.modelSettings.temperatureField')}
              rightSlot={
                <CwNumberInput
                  className="w-16 shrink-0"
                  appearance="compact"
                  value={temperature}
                  min={temperatureRange.min}
                  max={temperatureRange.max}
                  step={temperatureRange.step}
                  disabled={sending}
                  clearable={false}
                  align="center"
                  onChange={onTemperatureInput}
                />
              }
            />
          ) : null}
          {modelTools.map((tool) => (
            <CwCell
              key={tool.key}
              clickable={!sending}
              showArrow={false}
              onClick={() => onToggleModelTool?.(tool.key)}
              titleSlot={<span className="min-w-0 truncate">{tool.label}</span>}
              rightSlot={
                <div onClick={(event) => event.stopPropagation()}>
                  <CwCheckbox
                    size="small"
                    value={isToolEnabled(tool.key)}
                    disabled={sending}
                    onChange={() => onToggleModelTool?.(tool.key)}
                  />
                </div>
              }
            />
          ))}
        </CwCellGroup>
      </CwDiv>
    </div>
  )
}