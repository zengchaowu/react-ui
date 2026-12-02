import { CwNumberInput } from '../CwNumberInput'
import type { AiChatAvailableModel } from '@zengchaowu/shared/types/ai-chat'
import type { KnowledgeCollection } from '../aiChat/types'
import BsAiChatModelPicker from '../BsAiChatModelPicker/BsAiChatModelPicker'
import { BsAiChatKnowledgePicker } from '../BsAiChatKnowledgePicker'
import { useAiChatMainText } from '../../i18n/domains/aiChatMain'

export interface BsAiChatComposerToolbarProps {
  models: AiChatAvailableModel[]
  selectedModelId: string | null
  knowledgeCollections?: KnowledgeCollection[]
  selectedCollectionIds?: string[]
  sending: boolean
  /** 采样温度（模型能力允许时显示滑块） */
  temperature?: number
  /** 当前模型是否允许调节温度 */
  showTemperature?: boolean
  /** 当前模型可开的工具（开关条） */
  modelTools?: Array<{ key: string; label: string }>
  /** 已开启的工具 key */
  enabledTools?: string[]
  /** 模型变化（对应 Vue `update:selectedModelId`） */
  onSelectedModelIdChange?: (value: string | null) => void
  /** 知识库选择变化（对应 Vue `update:selectedCollectionIds`） */
  onSelectedCollectionIdsChange?: (value: string[]) => void
  /** 温度变化（对应 Vue `update:temperature`） */
  onTemperatureChange?: (value: number) => void
  /** 模型工具开关（对应 Vue `toggle-model-tool`） */
  onToggleModelTool?: (key: string) => void
}

/** 输入区工具栏：模型选择 + 知识库 + 采样温度 + 模型工具开关条 */
export default function BsAiChatComposerToolbar({
  models,
  selectedModelId,
  knowledgeCollections = [],
  selectedCollectionIds = [],
  sending,
  temperature = 0.7,
  showTemperature = false,
  modelTools = [],
  enabledTools = [],
  onSelectedModelIdChange,
  onSelectedCollectionIdsChange,
  onTemperatureChange,
  onToggleModelTool,
}: BsAiChatComposerToolbarProps) {
  const t = useAiChatMainText()

  const selectedModelCapabilities =
    models.find((m) => m.id === selectedModelId)?.capabilities ?? null

  /** 温度滑块范围（由模型 capabilities.parameters.temperature 决定） */
  const temperatureParam = selectedModelCapabilities?.parameters?.temperature
  const temperatureRange = temperatureParam?.enabled
    ? { min: temperatureParam.min, max: temperatureParam.max, step: 0.1 }
    : null

  /** CwNumberInput 可能给出 string，归一化为 number（NaN 忽略） */
  function handleTemperatureInput(value: number | string) {
    const n = typeof value === 'string' ? Number(value) : value
    if (Number.isNaN(n)) return
    onTemperatureChange?.(n)
  }

  function isModelToolEnabled(key: string) {
    return enabledTools.includes(key)
  }

  return (
    <div className="flex flex-wrap items-center gap-1">
      <BsAiChatModelPicker
        models={models}
        selectedModelId={selectedModelId}
        disabled={sending}
        onSelectedModelIdChange={onSelectedModelIdChange}
      />
      {knowledgeCollections.length > 0 ? (
        <BsAiChatKnowledgePicker
          collections={knowledgeCollections}
          selectedCollectionIds={selectedCollectionIds}
          disabled={sending}
          variant="workspace"
          onSelectedCollectionIdsChange={onSelectedCollectionIdsChange}
        />
      ) : null}
      {showTemperature && temperatureRange ? (
        <div className="ml-3 flex shrink-0 items-center gap-1.5">
          <span className="shrink-0 text-xs leading-none text-[var(--text-color-secondary)]">
            {t('aiChatMain.toolbar.temperature')}
          </span>
          <CwNumberInput
            className="w-10 shrink-0"
            appearance="compact"
            value={temperature}
            min={temperatureRange.min}
            max={temperatureRange.max}
            step={temperatureRange.step}
            disabled={sending}
            clearable={false}
            align="center"
            onChange={handleTemperatureInput}
          />
        </div>
      ) : null}
      {modelTools.map((tool) => (
        <button
          key={tool.key}
          type="button"
          className={[
            'ml-1.5 shrink-0 cursor-pointer rounded-md border bg-transparent px-2 py-[0.2rem] text-xs leading-tight disabled:cursor-not-allowed disabled:opacity-[0.55]',
            isModelToolEnabled(tool.key)
              ? 'border-[var(--brand-color-6)] bg-[color-mix(in_srgb,var(--brand-color-6)_12%,transparent)] text-[var(--brand-color-6)]'
              : 'border-[var(--border-color)] text-[var(--text-color-secondary)]',
          ].join(' ')}
          disabled={sending}
          aria-pressed={isModelToolEnabled(tool.key)}
          onClick={() => onToggleModelTool?.(tool.key)}
        >
          {tool.label}
        </button>
      ))}
    </div>
  )
}