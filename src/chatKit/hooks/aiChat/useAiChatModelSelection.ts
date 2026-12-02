import { useCallback, useMemo, useRef, useState } from 'react'
import type { AiChatAvailableModel } from '@zengchaowu/shared/functions/chat/api/aiChat'
import { defaultAiChatTemperatureForModel } from '@zengchaowu/shared/functions/ai/aiChatSessionOps'

/** 模型工具开关项（对应 Vue 共享 hook 的 `modelTools` 元素） */
export interface AiChatModelTool {
  key: string
  label: string
  defaultEnabled: boolean
}

/**
 * 模型列表 / 选中模型 / 温度 / 工具开关的纯状态管理（React 版）。
 * 对应 shared 的 `useBrowserAiChatModelSelection`（Vue），入参 / 返回字段一一对应。
 */
export function useAiChatModelSelection() {
  const [models, setModels] = useState<AiChatAvailableModel[]>([])
  const [selectedModelId, setSelectedModelId] = useState<string | null>(null)
  const [temperature, setTemperature] = useState(0.7)
  /** 当前模型可开启的工具 key */
  const [enabledTools, setEnabledTools] = useState<string[]>([])

  const modelsRef = useRef(models)
  modelsRef.current = models

  const selectedModel = useMemo(
    () => models.find((m) => m.id === selectedModelId) ?? null,
    [models, selectedModelId],
  )

  const showTemperature =
    selectedModel?.capabilities?.parameters?.temperature?.enabled === true

  const modelTools = useMemo<AiChatModelTool[]>(() => {
    const raw = selectedModel?.tools
    if (!Array.isArray(raw)) return []
    return raw
      .map((t) => {
        const key = String(t?.key ?? '').trim()
        if (!key) return null
        const label = String(t?.label ?? '').trim() || key
        return { key, label, defaultEnabled: t?.defaultEnabled !== false }
      })
      .filter((t): t is AiChatModelTool => t != null)
  }, [selectedModel])

  const applyModelSelection = useCallback(
    (modelId: string | null, opts?: { syncTemperature?: boolean }) => {
      setSelectedModelId(modelId)
      if (opts?.syncTemperature !== false) {
        setTemperature(
          defaultAiChatTemperatureForModel(
            modelsRef.current.find((m) => m.id === modelId),
          ),
        )
      }
      const tools = modelsRef.current.find((m) => m.id === modelId)?.tools
      setEnabledTools(
        Array.isArray(tools)
          ? tools
              .filter((t) => t?.defaultEnabled !== false)
              .map((t) => String(t?.key ?? '').trim())
              .filter(Boolean)
          : [],
      )
    },
    [],
  )

  const toggleModelTool = useCallback((key: string) => {
    const n = key.trim()
    if (!n) return
    setEnabledTools((prev) =>
      prev.includes(n) ? prev.filter((x) => x !== n) : [...prev, n],
    )
  }, [])

  return {
    models,
    setModels,
    selectedModelId,
    temperature,
    enabledTools,
    selectedModel,
    showTemperature,
    modelTools,
    applyModelSelection,
    toggleModelTool,
  }
}