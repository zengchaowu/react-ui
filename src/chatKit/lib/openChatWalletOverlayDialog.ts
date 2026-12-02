import { createElement, type ReactNode } from 'react'
import {
  chatOverlayDialogHostClass,
  type ChatOverlayDialogSizePreset,
} from '@zengchaowu/ui-shared/constants/chat/chatOverlayDialog'
import type { ChatWalletOverlayDialogHost } from '@zengchaowu/ui-shared/constants/chat/chatWalletOverlayDialog'
import { buildChatWalletFrameDialogContentClass } from '@zengchaowu/ui-shared/constants/chat/chatWalletFlowDialogStyles'
import { chatDialogSectionTitleClass } from '@zengchaowu/ui-shared/constants/chat/chatViewImLayoutClassnames'
import {
  showDynamicDialog,
  type ShowDynamicDialogReturn,
} from '../../components/CwDynamicDialog/showDynamicDialog'
import { translateCwText } from '../../i18n'
// 副作用：注册 chatIm 域文案（钱包发送标题；本模块不在组件内，只能走 translateCwText）
import '../../i18n/domains/chatIm'
import { openChatOverlayStackDialog } from './openChatOverlayStackDialog'

const HOST_SIZE: Record<ChatWalletOverlayDialogHost, ChatOverlayDialogSizePreset> = {
  send: 'walletSend',
  redEnvelopeOpen: 'walletRedEnvelopeOpen',
  redEnvelopeDetail: 'walletRedEnvelopeDetail',
  payPasswordVerify: 'walletPayPasswordVerify',
}

function hostFullscreenConfig(host: ChatWalletOverlayDialogHost) {
  switch (host) {
    case 'send':
      return { closeOnClickOutside: false, showCloseButton: false }
    case 'redEnvelopeOpen':
      return { closeOnClickOutside: true, showCloseButton: false }
    case 'redEnvelopeDetail':
      return { closeOnClickOutside: true, showCloseButton: false }
    case 'payPasswordVerify':
      return { closeOnClickOutside: false, showCloseButton: false }
  }
}

function hostModalCloseOnClickOutside(host: ChatWalletOverlayDialogHost): boolean {
  switch (host) {
    case 'send':
    case 'payPasswordVerify':
      return false
    default:
      return true
  }
}

function hostDialogChrome(host: ChatWalletOverlayDialogHost) {
  return host === 'payPasswordVerify' ? 'none' : 'light'
}

/**
 * 宽屏带 title 时与「选择 Agent」一致：直接 showDynamicDialog + 标准 header / 关闭钮。
 */
function openChatWalletFrameDialog(options: {
  host: ChatWalletOverlayDialogHost
  title: string
  wrapHost?: boolean
  render: (api: { close: () => void }) => ReactNode
}): ShowDynamicDialogReturn {
  let dialogHandle: ShowDynamicDialogReturn | null = null

  const close = () => {
    dialogHandle?.close()
  }

  const inner = options.render({ close })
  const component: ReactNode =
    options.wrapHost === false
      ? createElement('div', { className: 'contents' }, inner)
      : createElement('div', { className: chatOverlayDialogHostClass }, inner)

  dialogHandle = showDynamicDialog({
    component,
    config: {
      header: createElement('div', { className: chatDialogSectionTitleClass }, options.title),
      content: {
        class: buildChatWalletFrameDialogContentClass(HOST_SIZE[options.host]),
      },
      bodyPadding: false,
      bodyScroll: false,
      closeOnClickOutside: hostModalCloseOnClickOutside(options.host),
    },
  })

  return {
    promise: dialogHandle.promise,
    close,
  }
}

/**
 * 窄屏全屏 / 宽屏 CwDynamicDialog。
 * 宽屏且传入 title 时与「选择 Agent」一致：标准 header + 右上角关闭 + scale 入场。
 * 对应 Vue `openChatWalletOverlayDialog`。
 */
export function openChatWalletOverlayDialog(options: {
  isBelowMd: boolean
  host: ChatWalletOverlayDialogHost
  title?: string
  wrapHost?: boolean
  render: (api: { close: () => void }) => ReactNode
}): ShowDynamicDialogReturn {
  const title = options.title?.trim()
  const hasFrameHeader = Boolean(title && !options.isBelowMd)

  if (hasFrameHeader && title) {
    return openChatWalletFrameDialog({
      host: options.host,
      title,
      wrapHost: options.wrapHost,
      render: options.render,
    })
  }

  return openChatOverlayStackDialog({
    isBelowMd: options.isBelowMd,
    size: HOST_SIZE[options.host],
    chrome: hostDialogChrome(options.host),
    wrapHost: options.wrapHost,
    config: {
      fullscreen: hostFullscreenConfig(options.host),
      modal: {
        closeOnClickOutside: hostModalCloseOnClickOutside(options.host),
        showCloseButton: false,
        contentTransition: 'fade',
        bodyPadding: false,
        bodyScroll: false,
      },
    },
    render: options.render,
  })
}

export function resolveWalletLayoutHost(isBelowMd: boolean): 'fullscreen' | 'dialog' {
  return isBelowMd ? 'fullscreen' : 'dialog'
}

export function walletSendDialogTitle(mode: 'transfer' | 'red_envelope'): string {
  return mode === 'transfer'
    ? translateCwText('chatIm.transfer.title')
    : translateCwText('chatIm.redEnvelope.sendTitle')
}

/** 群聊等多步转账：顶栏须在 Stack list 内随 push 滑走（同会话设置），不可用 Dialog 固定 header */
export function walletSendUsesInnerStackNav(
  mode: 'transfer' | 'red_envelope',
  transferMemberCount: number,
): boolean {
  return mode === 'transfer' && transferMemberCount > 1
}

/** 宽屏发送流：单页用 CwDynamicDialog 固定 header，多步转账用 Stack 内嵌顶栏 */
export function resolveWalletSendDialogPresentation(options: {
  isBelowMd: boolean
  mode: 'transfer' | 'red_envelope'
  transferMemberCount: number
}): { title?: string; dialogFrameHeader: boolean } {
  const wideScreen = !options.isBelowMd
  const dialogFrameHeader =
    wideScreen && !walletSendUsesInnerStackNav(options.mode, options.transferMemberCount)
  return {
    title: dialogFrameHeader ? walletSendDialogTitle(options.mode) : undefined,
    dialogFrameHeader,
  }
}