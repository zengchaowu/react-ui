import type { Context } from 'react'
import { resolveChatPublicAssetOrigin } from '@zengchaowu/shared/functions/chat/lib/resolveChatStaticAssetBaseUrl'
import {
  CwMarkdownContentPreprocessorsKey,
  CwMarkdownInlineImageExtensionsKey,
  cwMarkdownVideoContentPreprocessors,
  cwMarkdownVideoInlineImageExtensions,
} from '../../components/CwMarkdown'
import type {
  CwMarkdownInlineImageExtension,
} from '../../components/CwMarkdown/types'
import type { CwMarkdownContentPreprocessor } from '@zengchaowu/ui-shared/components/CwMarkdown/types'
import { CwPublicAssetBaseUrlKey } from '../../utils/publicAssetBaseUrl'

/** 壳层需要注入给 Markdown / 资源组件的默认能力 */
export interface ChatShellCapabilities {
  /** 公共资源 origin（图标、表情等静态资源） */
  publicAssetBaseUrl: string
  /** 内联视频等 Markdown 内联图片扩展 */
  inlineImageExtensions: CwMarkdownInlineImageExtension[]
  /** Markdown 正文预处理链 */
  contentPreprocessors: CwMarkdownContentPreprocessor[]
  /** 对应 Vue `provide` 的三个注入键，React 侧按需作 `Context.Provider` 使用 */
  contexts: {
    publicAssetBaseUrl: Context<string | null>
    inlineImageExtensions: Context<CwMarkdownInlineImageExtension[]>
    contentPreprocessors: Context<CwMarkdownContentPreprocessor[]>
  }
}

/**
 * 根组件壳能力（对应 Vue `provideChatShellCapabilities`）。
 * React 没有 `provide`，这里返回需要注入的值与 Context：
 * 调用方用 `contexts.publicAssetBaseUrl.Provider` 等包裹根节点即可等价 Vue 的 provide。
 */
export function provideChatShellCapabilities(): ChatShellCapabilities {
  return {
    publicAssetBaseUrl: resolveChatPublicAssetOrigin(),
    inlineImageExtensions: cwMarkdownVideoInlineImageExtensions,
    contentPreprocessors: cwMarkdownVideoContentPreprocessors,
    contexts: {
      publicAssetBaseUrl: CwPublicAssetBaseUrlKey,
      inlineImageExtensions: CwMarkdownInlineImageExtensionsKey,
      contentPreprocessors: CwMarkdownContentPreprocessorsKey,
    },
  }
}