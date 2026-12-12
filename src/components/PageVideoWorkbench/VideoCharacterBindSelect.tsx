import {
  resolveCharacterBinding,
  withCharacterSelection,
} from '@zengchaowu/shared/functions/video/character'
import { VIDEO_VOICE_PRESETS } from '@zengchaowu/shared/functions/video/voices'
import type {
  VideoCharacter,
  VideoCharacterSelections,
} from '@zengchaowu/shared/types/videoCharacter'
import { useVideoWorkbenchText } from '../../i18n/domains/videoWorkbench'

/** 节点检查器里的角色区块：选角色 + 按维度选状态，并给出解析后的音色 / 外观预览 */
export interface VideoCharacterBindSelectProps {
  characters: VideoCharacter[]
  readonly: boolean
  characterId?: string
  selections?: VideoCharacterSelections
  /** 等价 Vue `update` 事件：整体写回节点绑定与选择 */
  onUpdate: (payload: {
    characterId: string
    selections: VideoCharacterSelections
  }) => void
  /** 等价 Vue `edit` 事件 */
  onEdit: (characterId: string) => void
  /** 等价 Vue `create` 事件 */
  onCreate: () => void
}

const SELECT_CLASS =
  'mb-2 w-full rounded-md border border-[var(--border-color)] bg-transparent px-2 py-1 text-xs outline-none'
const LABEL_CLASS = 'mb-1 block text-xs text-[var(--text-color-tertiary)]'

export function VideoCharacterBindSelect({
  characters,
  readonly,
  characterId,
  selections,
  onUpdate,
  onEdit,
  onCreate,
}: VideoCharacterBindSelectProps) {
  const t = useVideoWorkbenchText()

  const selectedCharacter = characterId
    ? characters.find((item) => item.id === characterId)
    : undefined

  /** 当前状态组合解析出的长相 + 声音（与后端生成时同一套规则） */
  const binding = resolveCharacterBinding(selectedCharacter, selections)

  const statusSummary =
    binding?.optionLabels.join(' · ') || t('videoWorkbench.characterBaseLook')

  /** 音色展示：目录内的走文案，目录外的直接显示 id（自定义音色时） */
  const voiceType = binding?.voiceType ?? ''
  const voicePreset = voiceType
    ? VIDEO_VOICE_PRESETS.find((item) => item.id === voiceType)
    : undefined
  const voiceLabel = voiceType
    ? voicePreset
      ? t(voicePreset.labelKey)
      : voiceType
    : ''

  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <label className="text-xs text-[var(--text-color-tertiary)]">
          {t('videoWorkbench.characterBindTitle')}
        </label>
        <button
          className="rounded px-1 text-xs text-[var(--text-color-tertiary)] hover:text-[var(--brand-color-6)]"
          onClick={onCreate}
        >
          {t('videoWorkbench.characterCreateShort')}
        </button>
      </div>
      <select
        className={SELECT_CLASS}
        value={characterId ?? ''}
        disabled={readonly}
        onChange={(event) => {
          // 换角色时清空状态选择：维度 id 在不同角色之间不通用
          onUpdate({ characterId: event.target.value, selections: {} })
        }}
      >
        <option value="">{t('videoWorkbench.characterBindNone')}</option>
        {characters.map((item) => (
          <option key={item.id} value={item.id}>
            {item.name}
          </option>
        ))}
      </select>

      {selectedCharacter && (
        <>
          {selectedCharacter.dims.map((dimension) => (
            <div key={dimension.id}>
              <label className={LABEL_CLASS}>{dimension.name}</label>
              <select
                className={SELECT_CLASS}
                value={selections?.[dimension.id] ?? ''}
                disabled={readonly || dimension.options.length === 0}
                onChange={(event) => {
                  if (!characterId) return
                  onUpdate({
                    characterId,
                    selections: withCharacterSelection(
                      selections,
                      dimension.id,
                      event.target.value,
                    ),
                  })
                }}
              >
                <option value="">{t('videoWorkbench.characterOptionNone')}</option>
                {dimension.options.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          ))}

          <p className="mb-1 text-xs leading-5 text-[var(--text-color-secondary)]">
            {t('videoWorkbench.characterStatusLabel')}: {statusSummary}
          </p>
          <p className="mb-1 text-xs leading-5 text-[var(--text-color-secondary)]">
            {t('videoWorkbench.characterVoiceLabel')}: {voiceLabel} ·{' '}
            {binding?.voiceSpeed ?? 1}x
          </p>
          {binding?.appearancePrompt && (
            <p className="mb-2 break-words text-xs leading-5 text-[var(--text-color-tertiary)]">
              {binding.appearancePrompt}
            </p>
          )}
          <button
            className="mb-2 w-full rounded-md border border-[var(--border-color)] px-2 py-1 text-xs text-[var(--text-color-secondary)] hover:text-[var(--brand-color-6)]"
            onClick={() => onEdit(selectedCharacter.id)}
          >
            {t('videoWorkbench.characterEdit')}
          </button>
        </>
      )}
    </div>
  )
}

export default VideoCharacterBindSelect
