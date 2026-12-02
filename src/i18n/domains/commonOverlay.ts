/** 通用弹层文案：确认框 / 输入型确认框 / 登录内容区（与 vue-ui 的 commonOverlay 域逐 key 对齐）。 */
import type { I18nTranslation } from '@zengchaowu/shared/reactive/createReactiveI18n'
import { createCwDomainI18n } from '../index'

export const zhCN: I18nTranslation = {
  shared: {
    confirmAction: '确认',
    cancel: '取消',
  },
  confirmDialog: {
    title: '确认',
    message: '确定要执行此操作吗？',
  },
  nameConfirmDialog: {
    title: '确认',
    message: '确定要执行此操作吗？',
    inputPlaceholder: '请输入名称',
    hintBefore: '请输入 ',
    hintAfter: ' 以确认',
  },
  login: {
    title: '登录',
    phoneLogin: '手机号登录',
    wechatLogin: '微信扫码登录',
    phoneLabel: '手机号',
    phonePlaceholder: '请输入手机号',
    codeLabel: '验证码',
    codePlaceholder: '请输入验证码',
    sendCode: '发送验证码',
    countdown: '{seconds}秒后重发',
    loginButton: '登录',
    loggingIn: '登录中...',
    sendCodeError: '发送失败，请稍后重试',
    loginError: '登录失败，请检查验证码',
    loginErrorGeneral: '登录失败，请稍后重试',
    wechatHint: '请使用微信扫描二维码登录',
    qrcodeLoading: '二维码加载中…',
    qrcodeLoadingNow: '正在加载二维码…',
    qrcodeImageAlt: '微信登录二维码',
    agreementRequired: '请先阅读并同意相关协议',
    wechatLoginLabel: '微信登录',
    oneTapLogin: '手机号一键登录',
    oneTapLoading: '登录中...',
    wechatNotConfigured: '未配置微信扫码登录',
    tokenMissing: '登录失败：未获取到 token',
  },
}

export const en: I18nTranslation = {
  shared: {
    confirmAction: 'Confirm',
    cancel: 'Cancel',
  },
  confirmDialog: {
    title: 'Confirm',
    message: 'Are you sure you want to continue?',
  },
  nameConfirmDialog: {
    title: 'Confirm',
    message: 'Are you sure you want to continue?',
    inputPlaceholder: 'Enter a name',
    hintBefore: 'Type ',
    hintAfter: ' to confirm',
  },
  login: {
    title: 'Sign in',
    phoneLogin: 'Sign in with phone',
    wechatLogin: 'Sign in with WeChat QR code',
    phoneLabel: 'Phone number',
    phonePlaceholder: 'Enter your phone number',
    codeLabel: 'Verification code',
    codePlaceholder: 'Enter the verification code',
    sendCode: 'Send code',
    countdown: 'Resend in {seconds}s',
    loginButton: 'Sign in',
    loggingIn: 'Signing in...',
    sendCodeError: 'Failed to send. Please try again later',
    loginError: 'Sign-in failed. Please check the verification code',
    loginErrorGeneral: 'Sign-in failed. Please try again later',
    wechatHint: 'Scan the QR code with WeChat to sign in',
    qrcodeLoading: 'Loading QR code…',
    qrcodeLoadingNow: 'Loading QR code…',
    qrcodeImageAlt: 'WeChat sign-in QR code',
    agreementRequired: 'Please read and agree to the terms first',
    wechatLoginLabel: 'Sign in with WeChat',
    oneTapLogin: 'One-tap phone sign-in',
    oneTapLoading: 'Signing in...',
    wechatNotConfigured: 'WeChat QR sign-in is not configured',
    tokenMissing: 'Sign-in failed: no token received',
  },
}

export const useCommonOverlayText = createCwDomainI18n('commonOverlay', zhCN, en)