/**
 * 输入框行内 atom 的上下文（React 端）。
 *
 * `BsDocumentNode` 渲染行内 atom 时只传 `node / path / atomStart / selected`，
 * 提及资料、图片预览、删除回调这些输入框专属能力通过 context 下发，
 * 注册表里因此只登记组件，不用为每个宿主再包一层。
 */
import { createContext, useContext } from 'react'
import type { DocEditorController } from '@zengchaowu/shared/functions/editor/doc/createDocEditorController'

/** 提及资料（宿主按 id 解析昵称 / 头像） */
export interface CwImComposerMentionProfile {
  label: string
  avatar?: string
}

/** 输入框 atom 上下文 */
export interface CwImComposerAtomContextValue {
  /** 执行删除等编辑命令 */
  controller: DocEditorController
  /** EmojiOne 资源根：表情缺 `src` 时按字形拼地址 */
  publicAssetBaseUrl: string
  /** 删除 chip 的 aria-label */
  removeAriaLabel: string
  /** 按 uid 解析提及资料 */
  resolveMentionProfile: (uid: string) => CwImComposerMentionProfile
  /** 该 uid 是否仍在当前成员池里 */
  isMentionInScope: (uid: string) => boolean
  /** 点击内联图片：打开大图预览 */
  onImagePreview: (previewSrc: string) => void
  /** 删除内联图片：宿主释放 blob 地址 */
  onImageRemove: (previewSrc: string) => void
}

/** 上下文对象 */
export const CwImComposerAtomContext = createContext<CwImComposerAtomContextValue | null>(null)

/** 取上下文：只在输入框内部使用，缺失时 atom 退化为只读展示 */
export function useCwImComposerAtomContext(): CwImComposerAtomContextValue | null {
  return useContext(CwImComposerAtomContext)
}
