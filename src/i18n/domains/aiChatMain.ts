/** aiChat 主区文案：主面板、顶栏、输入区、空状态、新建会话、模型选择、附件。 */
import type { I18nTranslation } from '@zengchaowu/shared/reactive/createReactiveI18n'
import { createCwDomainI18n } from '../index'

export const zhCN: I18nTranslation = {
  common: {
    back: '返回',
    cancel: '取消',
  },
  main: {
    share: '分享',
  },
  header: {
    aiDisclaimer: '内容由 AI 生成，请仔细甄别',
  },
  composer: {
    placeholder: '尽管问，带图也行',
    forkEditHint: '正在编辑历史消息，发送后将从这条继续',
    cancelEditAria: '取消编辑',
    remove: '移除',
  },
  toolbar: {
    temperature: '温度',
  },
  emptyWelcome: {
    loading: '加载推荐中',
  },
  newSession: {
    title: '开启新对话',
    titleWithShortcut: '{shortcut} · 开启新对话',
  },
  modelPicker: {
    placeholder: '选择模型',
  },
  modelSelect: {
    title: '选择模型',
  },
  modelSettings: {
    title: '模型设置',
    modelField: '模型',
    temperatureField: '采样温度',
  },
  attach: {
    defaultAriaLabel: '附件选项',
    empty: '暂无可用选项',
  },
}

export const en: I18nTranslation = {
  common: {
    back: 'Back',
    cancel: 'Cancel',
  },
  main: {
    share: 'Share',
  },
  header: {
    aiDisclaimer: 'AI-generated content. Please verify before use.',
  },
  composer: {
    placeholder: 'Ask anything — images welcome',
    forkEditHint:
      'Editing a previous message. Your reply will continue from this message.',
    cancelEditAria: 'Cancel editing',
    remove: 'Remove',
  },
  toolbar: {
    temperature: 'Temperature',
  },
  emptyWelcome: {
    loading: 'Loading suggestions',
  },
  newSession: {
    title: 'Start a new chat',
    titleWithShortcut: '{shortcut} · Start a new chat',
  },
  modelPicker: {
    placeholder: 'Select model',
  },
  modelSelect: {
    title: 'Select model',
  },
  modelSettings: {
    title: 'Model settings',
    modelField: 'Model',
    temperatureField: 'Sampling temperature',
  },
  attach: {
    defaultAriaLabel: 'Attachment options',
    empty: 'No options available',
  },
}

export const useAiChatMainText = createCwDomainI18n('aiChatMain', zhCN, en)