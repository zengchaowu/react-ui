import { translateCwText } from '../../i18n'

/** 附件面板动作 */
export type AiChatAttachSheetAction =
  | 'camera'
  | 'photo'
  | 'local-file'
  | 'voice-call'
  | 'knowledge'

export type AiChatAttachSheetListRight = { kind: 'text'; text: string }

export interface AiChatAttachSheetGridItem {
  action: AiChatAttachSheetAction
  label: string
  icon: string
}

export interface AiChatAttachSheetListItem {
  action: AiChatAttachSheetAction
  label: string
  icon: string
  right?: AiChatAttachSheetListRight
}

export interface AiChatAttachSheetConfig {
  grid: {
    columns: number
    gutter: number
    rowGap: number
    items: AiChatAttachSheetGridItem[]
  }
  list: {
    items: AiChatAttachSheetListItem[]
  }
}

/** 文案取值签名；组件内传 `useCommonText()` 返回的 t，才能随语言切换更新 */
export type AiChatAttachSheetTranslate = (
  key: string,
  params?: Record<string, unknown>,
) => string

/** 附件动作文案；每次调用读取当前语言，保证切换语言后即时生效 */
export function getAiChatAttachActionLabels(
  t: AiChatAttachSheetTranslate = translateCwText,
): Record<AiChatAttachSheetAction, string> {
  return {
    camera: t('common.attachSheet.camera'),
    photo: t('common.attachSheet.photo'),
    'local-file': t('common.attachSheet.localFile'),
    'voice-call': t('common.attachSheet.voiceCall'),
    knowledge: t('common.attachSheet.knowledge'),
  }
}

/** 模型 attachmentAccept 是否包含图片（拍摄入口只在这时出现） */
export function modelAcceptAllowsImages(accept: string): boolean {
  const tokens = accept
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  if (tokens.length === 0) return false
  if (tokens.some((t) => t === '*/*' || t === '*')) return true
  return tokens.some((t) => {
    const x = t.toLowerCase()
    if (x === 'image/*' || x.startsWith('image/')) return true
    return /^\.(jpe?g|png|gif|webp|bmp|tif|tiff|avif|heic|heif)$/i.test(x)
  })
}

/** 模型 attachmentAccept 是否包含图片以外的类型（非图片时才需要「文件」入口） */
export function modelAcceptAllowsNonImages(accept: string): boolean {
  return accept
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
    .some((t) => t === '*/*' || t === '*' || !t.startsWith('image/'))
}

export function buildAiChatAttachSheetConfig(
  opts?: {
    /** 是否展示照片；模型不支持附件时不展示 */
    showAttachments?: boolean
    /** 是否展示文件；模型 accept 含图片以外类型时才展示 */
    showFiles?: boolean
    /** 是否展示拍摄；模型 accept 含图片时展示 */
    showCamera?: boolean
    /** 是否展示知识库入口；无可用知识库时不展示 */
    showKnowledge?: boolean
    /** 是否展示语音通话入口；服务端未配置实时语音时不展示 */
    showVoiceCall?: boolean
    /** 已选知识库数量；用于右侧文案 */
    knowledgeSelectedCount?: number
  },
  t: AiChatAttachSheetTranslate = translateCwText,
): AiChatAttachSheetConfig {
  const showAttachments = opts?.showAttachments === true
  const showFiles = opts?.showFiles !== false
  const showCamera = opts?.showCamera === true
  const showKnowledge = opts?.showKnowledge === true
  const showVoiceCall = opts?.showVoiceCall !== false
  const knowledgeCount = Math.max(0, Math.floor(opts?.knowledgeSelectedCount ?? 0))
  const labels = getAiChatAttachActionLabels(t)
  const knowledgeRight: AiChatAttachSheetListRight =
    knowledgeCount > 0
      ? {
          kind: 'text',
          text: t('common.attachSheet.knowledgeSelected', {
            count: knowledgeCount,
          }),
        }
      : { kind: 'text', text: t('common.attachSheet.knowledgeUnselected') }

  const gridItems: AiChatAttachSheetGridItem[] = [
    ...(showCamera
      ? ([
          {
            action: 'camera',
            label: labels.camera,
            icon: 'common--media--camera-line',
          },
        ] satisfies AiChatAttachSheetGridItem[])
      : []),
    ...(showAttachments
      ? ([
          {
            action: 'photo',
            label: labels.photo,
            icon: 'common--media--image-line',
          },
        ] satisfies AiChatAttachSheetGridItem[])
      : []),
    ...(showAttachments && showFiles
      ? ([
          {
            action: 'local-file',
            label: labels['local-file'],
            icon: 'common--nav--file-line',
          },
        ] satisfies AiChatAttachSheetGridItem[])
      : []),
    ...(showVoiceCall
      ? ([
          {
            action: 'voice-call',
            label: labels['voice-call'],
            icon: 'chat--call--voice-call-line',
          },
        ] satisfies AiChatAttachSheetGridItem[])
      : []),
  ]

  return {
    grid: {
      columns: Math.min(4, Math.max(1, gridItems.length)),
      gutter: 10,
      rowGap: 10,
      items: gridItems,
    },
    list: {
      items: showKnowledge
        ? [
            {
              action: 'knowledge',
              label: labels.knowledge,
              icon: 'common--nav--history-line',
              right: knowledgeRight,
            },
          ]
        : [],
    },
  }
}