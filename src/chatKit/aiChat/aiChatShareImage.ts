import { readAiChatShareImageRuntimeConfig } from '@zengchaowu/shared/functions/chat/lib/aiChatShareImageRuntimeConfig'
import { markdownToPlainSummary } from '@zengchaowu/shared/functions/markdown/markdownToPlainSummary'
import { translateCwText } from '../../i18n'
// 引入域文件以注册 commonChatKit 文案，translateCwText 才能取到
import '../../i18n/domains/commonChatKit'

export { markdownToPlainSummary as toPlainSummary }

/** 截图/卡片宽度上限（px），避免桌面端截出超宽图片 */
const MAX_CAPTURE_WIDTH = 900
/** 卡片逻辑宽度 */
const CARD_WIDTH = 720

export interface AiChatShareCardInput {
  /** 用户提问 */
  question: string
  /** 助手回答（markdown 原文，内部会转成纯文本摘要） */
  answer: string
  /** 扫码后打开的分享链接 */
  shareUrl: string
  /** App 名称，例如「朝夕 AI」 */
  appName: string
  /** 品牌 Logo 地址；缺省使用站点根目录的 logo-colorful.svg */
  logoUrl?: string
}

function pageBackgroundColor(): string {
  const bg = getComputedStyle(document.body).backgroundColor
  if (!bg || bg === 'rgba(0, 0, 0, 0)' || bg === 'transparent') return '#ffffff'
  return bg
}

function requireDomToPng(): (element: HTMLElement, options?: Record<string, unknown>) => Promise<string> {
  const { domToPng } = readAiChatShareImageRuntimeConfig()
  if (!domToPng) {
    throw new Error('aiChatShareImage 未配置 domToPng：请在 app 入口调用 configureAiChatShareImageRuntime 注入')
  }
  return domToPng
}

function requireQrCodeToDataUrl(): (text: string, options?: Record<string, unknown>) => Promise<string> {
  const { qrCodeToDataUrl } = readAiChatShareImageRuntimeConfig()
  if (!qrCodeToDataUrl) {
    throw new Error('aiChatShareImage 未配置 qrCodeToDataUrl：请在 app 入口调用 configureAiChatShareImageRuntime 注入')
  }
  return qrCodeToDataUrl
}

/**
 * 截取某条消息（助手回复气泡）为图片。
 * 找不到气泡时退回整行（含头像），保证长回答也能完整截到（不受视口高度限制）。
 */
export async function captureAiChatMessageImage(messageId: string): Promise<string> {
  const id = String(messageId)
  const escaped = CSS.escape(id)
  const body = document.querySelector<HTMLElement>(
    `[data-cw-chat-message-bubble-body][data-chat-message-id="${escaped}"]`,
  )
  const row = document.querySelector<HTMLElement>(`[data-cw-message-row-id="${escaped}"]`)
  const target = body ?? row
  if (!target) throw new Error(translateCwText('commonChatKit.shareCard.messageNotFound'))

  const width = Math.min(target.scrollWidth || target.getBoundingClientRect().width, MAX_CAPTURE_WIDTH)
  const domToPng = requireDomToPng()
  return domToPng(target, {
    scale: 2,
    width: Math.max(Math.ceil(width) + 40, 1),
    backgroundColor: pageBackgroundColor(),
    style: {
      padding: '20px',
      borderRadius: '16px',
      boxSizing: 'border-box',
    },
  })
}

/** 生成分享卡片：问题 + 回答摘要 + 品牌 + 二维码 */
export async function renderAiChatShareCard(input: AiChatShareCardInput): Promise<string> {
  const qrCodeToDataUrl = requireQrCodeToDataUrl()
  const domToPng = requireDomToPng()
  const qrDataUrl = await qrCodeToDataUrl(input.shareUrl, {
    margin: 1,
    width: 240,
    color: { dark: '#111827', light: '#ffffff' },
  })
  const node = buildCardNode({
    question: truncate(
      input.question.trim() || translateCwText('commonChatKit.shareCard.emptyQuestion'),
      80,
    ),
    answer: markdownToPlainSummary(input.answer, 260),
    qrDataUrl,
    appName: input.appName,
    logoUrl: input.logoUrl,
  })
  const holder = document.createElement('div')
  holder.style.cssText = 'position:fixed;left:-10000px;top:0;pointer-events:none;'
  holder.appendChild(node)
  document.body.appendChild(holder)
  try {
    return await domToPng(node, {
      scale: 2,
      backgroundColor: '#ffffff',
      font: false,
    })
  } finally {
    holder.remove()
  }
}

function truncate(text: string, max: number): string {
  if (text.length <= max) return text
  return `${text.slice(0, max).trimEnd()}…`
}

function buildCardNode(input: {
  question: string
  answer: string
  qrDataUrl: string
  appName: string
  logoUrl?: string
}): HTMLElement {
  const root = document.createElement('div')
  root.style.cssText = [
    `width:${CARD_WIDTH}px`,
    'box-sizing:border-box',
    'padding:44px 44px 36px',
    'background:#ffffff',
    'color:#111827',
    'font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif',
  ].join(';')

  const header = document.createElement('div')
  header.style.cssText = 'display:flex;align-items:center;gap:12px;'

  const logo = document.createElement('img')
  logo.src = input.logoUrl ?? new URL('logo-colorful.svg', document.baseURI).href
  logo.width = 40
  logo.height = 40
  logo.style.cssText = 'width:40px;height:40px;border-radius:12px;display:block;'
  header.appendChild(logo)

  const brand = document.createElement('span')
  brand.textContent = input.appName
  brand.style.cssText = 'font-size:22px;font-weight:600;letter-spacing:0.5px;'
  header.appendChild(brand)

  root.appendChild(header)

  const question = document.createElement('div')
  question.textContent = input.question
  question.style.cssText =
    'margin-top:30px;font-size:28px;font-weight:700;line-height:1.42;white-space:pre-wrap;word-break:break-word;'
  root.appendChild(question)

  const answer = document.createElement('div')
  answer.textContent = input.answer
  answer.style.cssText =
    'margin-top:22px;font-size:20px;line-height:1.78;color:#4b5563;white-space:pre-wrap;word-break:break-word;'
  root.appendChild(answer)

  const divider = document.createElement('div')
  divider.style.cssText = 'margin-top:36px;height:1px;background:#e5e7eb;'
  root.appendChild(divider)

  const footer = document.createElement('div')
  footer.style.cssText = 'margin-top:26px;display:flex;align-items:center;gap:22px;'

  const qr = document.createElement('img')
  qr.src = input.qrDataUrl
  qr.style.cssText = 'width:118px;height:118px;display:block;'
  footer.appendChild(qr)

  const footerText = document.createElement('div')
  const line1 = document.createElement('div')
  line1.textContent = translateCwText('commonChatKit.shareCard.scanHint')
  line1.style.cssText = 'font-size:19px;font-weight:600;'
  const line2 = document.createElement('div')
  line2.textContent = translateCwText('commonChatKit.shareCard.generatedBy', {
    appName: input.appName,
  })
  line2.style.cssText = 'margin-top:8px;font-size:15px;color:#9ca3af;'
  footerText.appendChild(line1)
  footerText.appendChild(line2)
  footer.appendChild(footerText)

  root.appendChild(footer)
  return root
}