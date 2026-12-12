import { useRef, useState } from 'react'
import { normalizeVideoCharacterDims } from '@zengchaowu/shared/functions/video/character'
import {
  VIDEO_VOICE_PRESETS,
  VIDEO_VOICE_SPEEDS,
} from '@zengchaowu/shared/functions/video/voices'
import type {
  VideoCharacter,
  VideoCharacterDimension,
  VideoCharacterDimensionKind,
  VideoCharacterInput,
  VideoCharacterOption,
} from '@zengchaowu/shared/types/videoCharacter'
import { useVideoWorkbenchText } from '../../i18n/domains/videoWorkbench'

/** 角色编辑器：基础外观 + 默认音色 + 多维状态（每维可覆盖外观描述与音色） */
export interface VideoCharacterEditorProps {
  character: VideoCharacter
  readonly: boolean
  saving: boolean
  /** 画布选中节点可直接当封面的画面（图片原图 / 视频海报），为空则不显示快捷按钮 */
  coverCandidateUrl?: string
  /** 等价 Vue `save` 事件 */
  onSave: (input: VideoCharacterInput) => void
  /** 等价 Vue `cancel` 事件 */
  onCancel: () => void
  /** 等价 Vue `remove` 事件 */
  onRemove: () => void
}

const DIMENSION_KINDS: { value: VideoCharacterDimensionKind; label: string }[] = [
  { value: 'emotion', label: 'videoWorkbench.characterKindEmotion' },
  { value: 'look', label: 'videoWorkbench.characterKindLook' },
  { value: 'age', label: 'videoWorkbench.characterKindAge' },
  { value: 'custom', label: 'videoWorkbench.characterKindCustom' },
]

/** 草稿：编辑期间不动列表里的角色，点保存才整体回写 */
type CharacterDraft = {
  name: string
  baseAppearancePrompt: string
  coverUrl: string
  defaultVoiceType: string
  dims: VideoCharacterDimension[]
}

function cloneDims(dims: VideoCharacterDimension[]): VideoCharacterDimension[] {
  return dims.map((dimension) => ({
    ...dimension,
    options: dimension.options.map((option) => ({
      ...option,
      ...(option.referenceUrls ? { referenceUrls: [...option.referenceUrls] } : {}),
    })),
  }))
}

const LABEL_CLASS = 'mb-1 block text-xs text-[var(--text-color-tertiary)]'
const FIELD_CLASS =
  'mb-2 w-full rounded-md border border-[var(--border-color)] bg-transparent px-2 py-1 text-xs outline-none'
const ICON_BUTTON_CLASS =
  'shrink-0 rounded px-1 text-xs text-[var(--text-color-tertiary)] hover:text-[var(--error-color-6)] disabled:cursor-not-allowed disabled:opacity-50'

export function VideoCharacterEditor({
  character,
  readonly,
  saving,
  coverCandidateUrl,
  onSave,
  onCancel,
  onRemove,
}: VideoCharacterEditorProps) {
  const t = useVideoWorkbenchText()

  /** 新建维度 / 状态的 id：只在角色内唯一即可 */
  const seqRef = useRef(0)
  function localId(prefix: string): string {
    seqRef.current += 1
    return `${prefix}-${Date.now().toString(36)}-${seqRef.current}`
  }

  const [draft, setDraft] = useState<CharacterDraft>(() => ({
    name: character.name,
    baseAppearancePrompt: character.baseAppearancePrompt,
    coverUrl: character.coverUrl ?? '',
    defaultVoiceType: character.defaultVoiceType ?? '',
    dims: cloneDims(character.dims),
  }))

  function mapDimension(
    dimensionId: string,
    mapper: (dimension: VideoCharacterDimension) => VideoCharacterDimension,
  ): void {
    setDraft((prev) => ({
      ...prev,
      dims: prev.dims.map((dimension) =>
        dimension.id === dimensionId ? mapper(dimension) : dimension,
      ),
    }))
  }

  function mapOption(
    dimensionId: string,
    optionId: string,
    mapper: (option: VideoCharacterOption) => VideoCharacterOption,
  ): void {
    mapDimension(dimensionId, (dimension) => ({
      ...dimension,
      options: dimension.options.map((option) =>
        option.id === optionId ? mapper(option) : option,
      ),
    }))
  }

  function addDimension(): void {
    setDraft((prev) => ({
      ...prev,
      dims: [
        ...prev.dims,
        {
          id: localId('dim'),
          name: t('videoWorkbench.characterDimensionDefaultName'),
          kind: 'custom',
          options: [],
        },
      ],
    }))
  }

  function removeDimension(index: number): void {
    setDraft((prev) => ({
      ...prev,
      dims: prev.dims.filter((_, current) => current !== index),
    }))
  }

  function addOption(dimensionId: string): void {
    mapDimension(dimensionId, (dimension) => ({
      ...dimension,
      options: [...dimension.options, { id: localId('opt'), label: '' }],
    }))
  }

  function removeOption(dimensionId: string, optionId: string): void {
    mapDimension(dimensionId, (dimension) => ({
      ...dimension,
      options: dimension.options.filter((option) => option.id !== optionId),
    }))
  }

  /** 保存：先按 shared 规则归一（丢掉空状态），空名称走兜底文案 */
  function onSubmit(): void {
    const dims = normalizeVideoCharacterDims(draft.dims).map((dimension) => ({
      ...dimension,
      options: dimension.options.filter((option) => option.label),
    }))
    onSave({
      name: draft.name.trim() || t('videoWorkbench.characterNewName'),
      baseAppearancePrompt: draft.baseAppearancePrompt.trim(),
      coverUrl: draft.coverUrl.trim() || null,
      defaultVoiceType: draft.defaultVoiceType.trim() || null,
      dims,
    })
  }

  return (
    <div className="space-y-2">
      <label className={LABEL_CLASS}>{t('videoWorkbench.characterName')}</label>
      <input
        className={FIELD_CLASS}
        value={draft.name}
        placeholder={t('videoWorkbench.characterNewName')}
        disabled={readonly}
        onChange={(event) =>
          setDraft((prev) => ({ ...prev, name: event.target.value }))
        }
      />

      <label className={LABEL_CLASS}>
        {t('videoWorkbench.characterBaseAppearance')}
      </label>
      <textarea
        className="mb-2 h-16 w-full resize-none rounded-md border border-[var(--border-color)] bg-transparent px-2 py-1 text-xs leading-5 outline-none"
        value={draft.baseAppearancePrompt}
        placeholder={t('videoWorkbench.characterBaseAppearanceHint')}
        disabled={readonly}
        onChange={(event) =>
          setDraft((prev) => ({ ...prev, baseAppearancePrompt: event.target.value }))
        }
      />

      <label className={LABEL_CLASS}>{t('videoWorkbench.characterCoverUrl')}</label>
      <input
        className={FIELD_CLASS}
        value={draft.coverUrl}
        placeholder={t('videoWorkbench.characterCoverUrlHint')}
        disabled={readonly}
        onChange={(event) =>
          setDraft((prev) => ({ ...prev, coverUrl: event.target.value }))
        }
      />
      {coverCandidateUrl && (
        <button
          className="mb-2 w-full rounded-md border border-dashed border-[var(--border-color)] px-2 py-1 text-xs text-[var(--text-color-secondary)] transition-colors hover:border-[var(--brand-color-6)] hover:text-[var(--brand-color-6)] disabled:cursor-not-allowed disabled:opacity-50"
          disabled={readonly}
          onClick={() =>
            setDraft((prev) => ({ ...prev, coverUrl: coverCandidateUrl }))
          }
        >
          {t('videoWorkbench.characterCoverFromNode')}
        </button>
      )}

      <label className={LABEL_CLASS}>
        {t('videoWorkbench.characterDefaultVoice')}
      </label>
      <select
        className={FIELD_CLASS}
        value={draft.defaultVoiceType}
        disabled={readonly}
        onChange={(event) =>
          setDraft((prev) => ({ ...prev, defaultVoiceType: event.target.value }))
        }
      >
        <option value="">{t('videoWorkbench.characterUseDefault')}</option>
        {VIDEO_VOICE_PRESETS.map((voice) => (
          <option key={voice.id} value={voice.id}>
            {t(voice.labelKey)}
          </option>
        ))}
      </select>

      <p className="pb-1 text-xs text-[var(--text-color-tertiary)]">
        {t('videoWorkbench.characterDimensions')}
      </p>

      {draft.dims.map((dimension, dimIndex) => (
        <div
          key={dimension.id}
          className="mb-2 rounded-md border border-[var(--border-color)] p-2"
        >
          <div className="mb-1 flex items-center gap-1">
            <input
              className="min-w-0 flex-1 rounded border border-[var(--border-color)] bg-transparent px-1.5 py-1 text-xs outline-none"
              value={dimension.name}
              placeholder={t('videoWorkbench.characterDimName')}
              disabled={readonly}
              onChange={(event) =>
                mapDimension(dimension.id, (item) => ({
                  ...item,
                  name: event.target.value,
                }))
              }
            />
            <select
              className="w-16 shrink-0 rounded border border-[var(--border-color)] bg-transparent px-1 py-1 text-xs outline-none"
              value={dimension.kind}
              disabled={readonly}
              onChange={(event) =>
                mapDimension(dimension.id, (item) => ({
                  ...item,
                  kind: event.target.value as VideoCharacterDimensionKind,
                }))
              }
            >
              {DIMENSION_KINDS.map((kind) => (
                <option key={kind.value} value={kind.value}>
                  {t(kind.label)}
                </option>
              ))}
            </select>
            <button
              className={ICON_BUTTON_CLASS}
              disabled={readonly}
              onClick={() => removeDimension(dimIndex)}
            >
              ×
            </button>
          </div>

          {dimension.options.map((option) => (
            <div
              key={option.id}
              className="mb-1 rounded bg-[var(--bg-color-tertiarycontainer)] p-1.5"
            >
              <div className="mb-1 flex items-center gap-1">
                <input
                  className="min-w-0 flex-1 rounded border border-[var(--border-color)] bg-transparent px-1.5 py-1 text-xs outline-none"
                  value={option.label}
                  placeholder={t('videoWorkbench.characterOptionLabel')}
                  disabled={readonly}
                  onChange={(event) =>
                    mapOption(dimension.id, option.id, (item) => ({
                      ...item,
                      label: event.target.value,
                    }))
                  }
                />
                <button
                  className={ICON_BUTTON_CLASS}
                  disabled={readonly}
                  onClick={() => removeOption(dimension.id, option.id)}
                >
                  ×
                </button>
              </div>
              <input
                className="mb-1 w-full rounded border border-[var(--border-color)] bg-transparent px-1.5 py-1 text-xs outline-none"
                value={option.appearancePrompt ?? ''}
                placeholder={t('videoWorkbench.characterOptionAppearance')}
                disabled={readonly}
                onChange={(event) =>
                  mapOption(dimension.id, option.id, (item) => ({
                    ...item,
                    appearancePrompt: event.target.value,
                  }))
                }
              />
              <input
                className="mb-1 w-full rounded border border-[var(--border-color)] bg-transparent px-1.5 py-1 text-xs outline-none"
                value={option.emotionPrompt ?? ''}
                placeholder={t('videoWorkbench.characterOptionEmotion')}
                disabled={readonly}
                onChange={(event) =>
                  mapOption(dimension.id, option.id, (item) => ({
                    ...item,
                    emotionPrompt: event.target.value,
                  }))
                }
              />
              <div className="flex gap-1">
                <select
                  className="min-w-0 flex-1 rounded border border-[var(--border-color)] bg-transparent px-1 py-1 text-xs outline-none"
                  value={option.voiceType ?? ''}
                  disabled={readonly}
                  onChange={(event) => {
                    const value = event.target.value
                    mapOption(dimension.id, option.id, (item) => {
                      const next = { ...item }
                      if (value) next.voiceType = value
                      else delete next.voiceType
                      return next
                    })
                  }}
                >
                  <option value="">{t('videoWorkbench.characterUseDefault')}</option>
                  {VIDEO_VOICE_PRESETS.map((voice) => (
                    <option key={voice.id} value={voice.id}>
                      {t(voice.labelKey)}
                    </option>
                  ))}
                </select>
                <select
                  className="w-16 shrink-0 rounded border border-[var(--border-color)] bg-transparent px-1 py-1 text-xs outline-none"
                  value={option.voiceSpeed ? String(option.voiceSpeed) : ''}
                  disabled={readonly}
                  onChange={(event) => {
                    const value = Number(event.target.value)
                    mapOption(dimension.id, option.id, (item) => {
                      const next = { ...item }
                      if (Number.isFinite(value) && value > 0) next.voiceSpeed = value
                      else delete next.voiceSpeed
                      return next
                    })
                  }}
                >
                  <option value="">{t('videoWorkbench.characterUseDefault')}</option>
                  {VIDEO_VOICE_SPEEDS.map((speed) => (
                    <option key={speed} value={String(speed)}>
                      {speed.toFixed(1)}x
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ))}

          <button
            className="w-full rounded border border-dashed border-[var(--border-color)] px-1 py-1 text-xs text-[var(--text-color-tertiary)] hover:text-[var(--brand-color-6)] disabled:cursor-not-allowed disabled:opacity-50"
            disabled={readonly}
            onClick={() => addOption(dimension.id)}
          >
            {t('videoWorkbench.characterAddOption')}
          </button>
        </div>
      ))}

      <button
        className="w-full rounded-md border border-[var(--border-color)] px-2 py-1 text-xs text-[var(--text-color-secondary)] hover:text-[var(--brand-color-6)] disabled:cursor-not-allowed disabled:opacity-50"
        disabled={readonly}
        onClick={addDimension}
      >
        {t('videoWorkbench.characterAddDimension')}
      </button>

      <div className="flex gap-2 pt-1">
        <button
          className="flex-1 rounded-md bg-[var(--brand-color-6)] px-2 py-1.5 text-xs text-white disabled:cursor-not-allowed disabled:opacity-50"
          disabled={readonly || saving}
          onClick={onSubmit}
        >
          {saving
            ? t('videoWorkbench.characterSaving')
            : t('videoWorkbench.characterSave')}
        </button>
        <button
          className="flex-1 rounded-md border border-[var(--border-color)] px-2 py-1.5 text-xs text-[var(--text-color-secondary)] hover:text-[var(--brand-color-6)]"
          onClick={onCancel}
        >
          {t('videoWorkbench.characterCancel')}
        </button>
      </div>
      <button
        className="w-full rounded-md border border-[var(--border-color)] px-2 py-1.5 text-xs text-[var(--text-color-secondary)] hover:text-[var(--error-color-6)] disabled:cursor-not-allowed disabled:opacity-50"
        disabled={readonly}
        onClick={onRemove}
      >
        {t('videoWorkbench.characterDelete')}
      </button>
    </div>
  )
}

export default VideoCharacterEditor
