import { useState } from 'react'
import CwButton from '../CwButton/CwButton'
import CwInput from '../CwInput/CwInput'
import { CwSelect } from '../CwSelect'
import { CwTextarea } from '../CwTextarea'
import { showMessage } from '../../utils/appMessage'
import type {
  BsDistributeAppFormDialogProps,
  BsDistributeAppFormValue,
  DistributeAppPlatform,
} from './types'
import { useChatImText } from '../../i18n/domains/chatIm'

const NAME_SUFFIX = '.dist'

const platformOptions: { label: string; value: DistributeAppPlatform }[] = [
  { label: 'Android', value: 'android' },
  { label: 'iOS', value: 'ios' },
  { label: 'HarmonyOS', value: 'harmony' },
]

/** 应用分发表单：创建 / 编辑安装包基础信息 */
export default function BsDistributeAppFormDialog({
  mode = 'create',
  initialValue = {},
  platformDisabled = false,
  submit,
  onCreated,
  onCancel,
}: BsDistributeAppFormDialogProps) {
  const t = useChatImText()

  /** 仅编辑后缀之前的部分；后缀 `.dist` 锁定，不允许修改 */
  const [name, setName] = useState(() => {
    const initialRawName = initialValue.name ?? ''
    return mode === 'create' && initialRawName.endsWith(NAME_SUFFIX)
      ? initialRawName.slice(0, -NAME_SUFFIX.length)
      : initialRawName
  })
  const [platform, setPlatform] = useState<DistributeAppPlatform>(
    initialValue.platform ?? 'android',
  )
  const [bundleId, setBundleId] = useState(initialValue.bundleId ?? '')
  const [description, setDescription] = useState(initialValue.description ?? '')
  const [submitting, setSubmitting] = useState(false)

  /** 提交时拼回后缀 */
  const fullName = () => {
    if (mode === 'create') return `${name.trim()}${NAME_SUFFIX}`
    return name
  }

  const handleSubmit = async () => {
    if (submitting) return

    const baseName = name.trim()
    if (mode === 'create' && !baseName) {
      showMessage(t('chatIm.distributeApp.appNameRequired'), 'warning')
      return
    }

    const trimmedBundleId = bundleId.trim()
    if (!trimmedBundleId) {
      showMessage(t('chatIm.distributeApp.bundleIdRequired'), 'warning')
      return
    }

    const value: BsDistributeAppFormValue = {
      name: mode === 'create' ? fullName() : name,
      platform,
      bundleId: trimmedBundleId,
      description,
    }

    setSubmitting(true)
    try {
      const ok = await submit(value)
      if (ok === true) onCreated?.(value)
    } catch {
      // 异常提示由宿主统一处理，当前表单内容保持不变。
    } finally {
      setSubmitting(false)
    }
  }

  const handleEnterKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Enter') return
    event.preventDefault()
    void handleSubmit()
  }

  return (
    <div className="flex flex-col gap-4 px-1 py-1">
      {mode === 'create' ? (
        <div className="space-y-1.5">
          <div className="px-0.5 text-xs text-[var(--text-color-primary)]">
            {t('chatIm.distributeApp.appName')}
          </div>
          <CwInput
            value={name}
            onChange={(value: string) => {
              setName(value)
            }}
            placeholder={t('chatIm.distributeApp.appNamePlaceholder')}
            clearable
            onKeyDown={handleEnterKeyDown}
            suffixSlot={
              <span className="text-[var(--text-color-secondary)]">{NAME_SUFFIX}</span>
            }
          />
        </div>
      ) : null}

      <div className="space-y-1.5">
        <div className="px-0.5 text-xs text-[var(--text-color-primary)]">
          {t('chatIm.distributeApp.platform')}
        </div>
        <CwSelect
          value={platform}
          options={platformOptions}
          disabled={platformDisabled}
          clearable={false}
          onChange={(value) => {
            if (value == null || Array.isArray(value)) return
            setPlatform(value as DistributeAppPlatform)
          }}
        />
        {platformDisabled ? (
          <div className="px-0.5 text-xs text-[var(--text-color-secondary)]">
            {t('chatIm.distributeApp.platformLocked')}
          </div>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <div className="px-0.5 text-xs text-[var(--text-color-primary)]">
          {t('chatIm.distributeApp.bundleId')}
        </div>
        <CwInput
          value={bundleId}
          onChange={(value: string) => {
            setBundleId(value)
          }}
          placeholder={t('chatIm.distributeApp.bundleIdPlaceholder')}
          clearable
          onKeyDown={handleEnterKeyDown}
        />
      </div>

      <div className="space-y-1.5">
        <div className="px-0.5 text-xs text-[var(--text-color-primary)]">
          {t('chatIm.distributeApp.description')}
        </div>
        <CwTextarea
          value={description}
          onChange={(value: string) => {
            setDescription(value)
          }}
          placeholder={t('chatIm.distributeApp.descriptionPlaceholder')}
          rows={4}
        />
      </div>

      <div className="flex justify-end gap-2">
        <CwButton type="default" disabled={submitting} onClick={() => onCancel?.()}>
          {t('chatIm.common.cancel')}
        </CwButton>
        <CwButton
          type="primary"
          loading={submitting}
          onClick={() => {
            void handleSubmit()
          }}
        >
          {mode === 'create'
            ? t('chatIm.distributeApp.create')
            : t('chatIm.distributeApp.save')}
        </CwButton>
      </div>
    </div>
  )
}