import type { ComponentType } from 'react'
import ChatMobileSubPage from '../../components/CwChatMobileSubPage/CwChatMobileSubPage'
import {
  tryPushCwNarrowStackPage,
  type CwNarrowStackComponent,
} from '../../components/CwNarrowStackHost/registry'
import { translateCwText } from '../../i18n'

export interface PushCwNarrowFormPageOptions {
  title: string
  /** 表单主体；会收到 `narrow: true` 与 `bodyProps` */
  body: CwNarrowStackComponent
  bodyProps?: Record<string, unknown>
}

interface CwNarrowFormStackPageProps {
  title: string
  body: ComponentType<Record<string, unknown>>
  bodyProps?: Record<string, unknown>
  close: () => void
}

/** 窄屏表单子页骨架：顶栏 + 返回 + 可滚动内容区（对应 Vue `CwNarrowFormStackPage`） */
function CwNarrowFormStackPage({
  title,
  body: Body,
  bodyProps,
  close,
}: CwNarrowFormStackPageProps) {
  return (
    <ChatMobileSubPage
      title={title}
      backAriaLabel={translateCwText('commonChatKit.narrowPage.back')}
      onBack={close}
    >
      <Body narrow {...bodyProps} />
    </ChatMobileSubPage>
  )
}

/** 窄屏把表单推进 CwStack。没有页面栈时返回 null，调用方再走弹窗。 */
export function pushCwNarrowFormPage(
  options: PushCwNarrowFormPageOptions,
): { close: () => void } | null {
  const handle = tryPushCwNarrowStackPage(
    CwNarrowFormStackPage as unknown as CwNarrowStackComponent,
    {
      title: options.title,
      body: options.body,
      bodyProps: options.bodyProps,
    },
  )
  return handle ? { close: () => handle.close() } : null
}