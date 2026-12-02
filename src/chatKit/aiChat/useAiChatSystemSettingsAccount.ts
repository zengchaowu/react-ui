import { useEffect, useRef, useState } from 'react'
import type { UserItem } from '@zengchaowu/shared/functions/api/createUserApi'
import {
  clearAuthTokens,
  getAuthToken,
  onAuthTokensChanged,
} from '@zengchaowu/shared/functions/auth/browserAuthSingleton'
import BsAiChatBindPhoneDialog from '../../components/BsAiChatBindPhoneDialog/BsAiChatBindPhoneDialog'
import BsAiChatBindWechatDialog from '../../components/BsAiChatBindWechatDialog/BsAiChatBindWechatDialog'
import { showAiChatBindPhoneDialog } from '../../components/BsAiChatBindPhoneDialog/showAiChatBindPhoneDialog'
import { showAiChatBindWechatDialog } from '../../components/BsAiChatBindWechatDialog/showAiChatBindWechatDialog'
import { pickUserAvatarCropBlob } from '../../components/CwImageCropperSheet'
import type { AiChatWechatBindDeps } from '../../components/aiChat/types'
import { showConfirm, showMessage } from '../../utils/appMessage'
import { useCommonChatKitText } from '../../i18n/domains/commonChatKit'

/** 窄屏表单页入栈能力；无页面栈时返回 null，调用方再走弹窗。 */
export type PushAiChatNarrowFormPage = (options: {
  title: string
  body: unknown
  bodyProps?: Record<string, unknown>
}) => { close: () => void } | null

/** 创建设置页账户区所需的 app 级注入 */
export interface CreateUseAiChatSystemSettingsAccountOptions {
  /** 当前是否窄屏全屏页（绑定弹层走 push 页） */
  isNarrow: () => boolean
  /** 关闭设置页 */
  close: () => void
  /** 登录态同步后切到「账户」分类 */
  showAccountNav: () => Promise<void>
  /** 打开手机号登录弹层，返回是否登录成功 */
  openPhoneLoginDialog: () => Promise<boolean>
  /** 窄屏表单页入栈 */
  pushNarrowFormPage: PushAiChatNarrowFormPage
  /** 上报退出登录 */
  trackLogout: () => void
  /** 上传裁剪后的头像，返回公网 URL */
  uploadUserAvatar: (uid: string, blob: Blob) => Promise<string>
  /** 刷新积分余额 */
  refreshPointsBalance: () => void | Promise<unknown>
  /** 当前登录用户（宿主 store 读取，等价 Vue `adminCurrentUser`） */
  getCurrentUser: () => UserItem | null
  /** 重新拉取当前用户（等价 Vue `refreshAdminCurrentUser`） */
  refreshCurrentUser: () => Promise<void>
  /** 头像更新后写回宿主的用户态 */
  applyCurrentUser: (user: UserItem) => void
  /** 更新当前用户资料（头像） */
  updateMe: (body: { avatar: string }) => Promise<UserItem>
  /** 注销当前账号 */
  closeMe: () => Promise<unknown>
  /** 发送绑定手机号验证码 */
  sendBindPhoneSms: (phone: string) => Promise<{ success: boolean; error?: string }>
  /** 校验验证码并绑定手机号 */
  bindPhone: (phone: string, code: string) => Promise<unknown>
  /** 微信绑定能力 */
  wechatBindDeps: AiChatWechatBindDeps
  /** 当前环境是否可提供微信绑定 */
  canOfferWechatBind: () => boolean
}

/** 设置页账户区对外状态与动作（与 `AiChatSystemSettingsDeps` 账户段对齐） */
export interface AiChatSystemSettingsAccount {
  displayName: string
  avatarUploading: boolean
  closingAccount: boolean
  isLoggedIn: boolean
  accountPanelKey: string
  showWechatBind: boolean
  phoneBindLabel: string
  phoneBindIcon: string
  phoneBindAriaLabel: string
  wechatBindLabel: string
  wechatBindIcon: string
  wechatBindAriaLabel: string
  openAvatarCropper: () => void
  openBindPhone: () => void
  openBindWechat: () => void
  onLogin: () => void
  onLogout: () => void
  onCloseAccount: () => void
  syncAccountAfterAuthChange: () => Promise<void>
}

/**
 * 设置页账户区：登录/退出/注销、头像上传、手机号与微信绑定。
 * 对应 Vue `createUseAiChatSystemSettingsAccount`：
 * - Vue 的 `adminCurrentUser` / `useUserApi` 改为宿主注入（`getCurrentUser` 等）
 * - 账号绑定接口与 `canOfferWechatBind` 由宿主注入
 * - `computed` 改为每次渲染直接求值，`watch(token)` 改为订阅 `onAuthTokensChanged`
 */
export function createUseAiChatSystemSettingsAccount(
  options: CreateUseAiChatSystemSettingsAccountOptions,
) {
  return function useAiChatSystemSettingsAccount(): AiChatSystemSettingsAccount {
    const t = useCommonChatKitText()
    const optionsRef = useRef(options)
    optionsRef.current = options

    /** 与侧栏积分 chip 一致：用 token 快照，避免登录后状态不刷新 */
    const [authToken, setAuthToken] = useState<string | null>(() => getAuthToken())
    const [avatarUploading, setAvatarUploading] = useState(false)
    const avatarUploadingRef = useRef(false)
    const [closingAccount, setClosingAccount] = useState(false)

    const updateAvatarUploading = (value: boolean) => {
      avatarUploadingRef.current = value
      setAvatarUploading(value)
    }

    const user = options.getCurrentUser()
    const isLoggedIn = Boolean(authToken && user)

    async function syncAccountAfterAuthChange() {
      await optionsRef.current.refreshCurrentUser()
      await optionsRef.current.refreshPointsBalance()
      await optionsRef.current.showAccountNav()
    }

    const syncRef = useRef(syncAccountAfterAuthChange)
    syncRef.current = syncAccountAfterAuthChange

    useEffect(() => {
      let prevToken = getAuthToken()
      return onAuthTokensChanged(() => {
        const token = getAuthToken()
        setAuthToken(token)
        if (token === prevToken || !token) {
          prevToken = token
          return
        }
        prevToken = token
        // 登录弹层内已 refresh；此处兜底同步设置页（含其它入口写入 token 的情况）
        void syncRef.current()
      })
    }, [])

    const displayName = (() => {
      const name = user?.name?.trim()
      if (name) return name
      const phone = user?.phone?.trim()
      if (phone) return phone
      const wechat = user?.wechat_nickname?.trim()
      if (wechat) return wechat
      if (authToken && user) return t('commonChatKit.account.loggedIn')
      return t('commonChatKit.account.notLoggedIn')
    })()

    /** 登录身份变化时重挂账户区，避免弹层内子树残留未登录态 */
    const accountPanelKey = user?.id?.trim() || authToken || 'guest'
    const showWechatBind = options.canOfferWechatBind()

    const phoneBound = Boolean(user?.phone?.trim())
    const phoneBindLabel = user?.phone?.trim() || t('commonChatKit.account.notBound')
    const phoneBindIcon = phoneBound
      ? 'common--action--refresh-line'
      : 'common--action--link-line'
    const phoneBindAriaLabel = phoneBound
      ? t('commonChatKit.account.changePhone')
      : t('commonChatKit.account.bindPhone')

    const wechatBound = Boolean(user?.wechat_openid || user?.wechat_nickname)
    const wechatNickname = user?.wechat_nickname?.trim()
    const wechatBindLabel = wechatNickname
      ? wechatNickname
      : wechatBound
        ? t('commonChatKit.account.bound')
        : t('commonChatKit.account.notBound')
    const wechatBindIcon = wechatBound
      ? 'common--action--refresh-line'
      : 'common--action--link-line'
    const wechatBindAriaLabel = wechatBound
      ? t('commonChatKit.account.rebindWechat')
      : t('commonChatKit.account.bindWechat')

    async function onBoundSuccess() {
      await optionsRef.current.refreshCurrentUser()
    }

    async function openAvatarCropper() {
      const opts = optionsRef.current
      if (!getAuthToken() || avatarUploadingRef.current) return
      try {
        const result = await pickUserAvatarCropBlob({
          onAccept: () => {
            updateAvatarUploading(true)
          },
        })
        if (result === 'cancel') return
        const uid = opts.getCurrentUser()?.id?.trim()
        if (!uid) {
          showMessage(t('commonChatKit.account.missingUser'), 'error')
          return
        }
        updateAvatarUploading(true)
        const url = await opts.uploadUserAvatar(uid, result)
        const next = await opts.updateMe({ avatar: url })
        opts.applyCurrentUser(next)
        showMessage(t('commonChatKit.account.avatarUpdated'), 'success')
      } catch (e) {
        showMessage(
          (e as Error)?.message || t('commonChatKit.account.avatarUpdateFailed'),
          'error',
        )
      } finally {
        updateAvatarUploading(false)
      }
    }

    function openBindPhone() {
      const opts = optionsRef.current
      const current = opts.getCurrentUser()
      const title = current?.phone
        ? t('commonChatKit.account.changePhone')
        : t('commonChatKit.account.bindPhone')
      const initialPhone = current?.phone ?? ''
      if (opts.isNarrow()) {
        let closePage = () => {}
        const stacked = opts.pushNarrowFormPage({
          title,
          body: BsAiChatBindPhoneDialog,
          bodyProps: {
            initialPhone,
            sendSms: opts.sendBindPhoneSms,
            bindPhone: opts.bindPhone,
            onBound: () => {
              void onBoundSuccess()
              closePage()
            },
          },
        })
        if (stacked) {
          closePage = stacked.close
          return
        }
      }
      showAiChatBindPhoneDialog({
        title,
        initialPhone,
        sendSms: opts.sendBindPhoneSms,
        bindPhone: opts.bindPhone,
        onBound: () => {
          void onBoundSuccess()
        },
      })
    }

    function openBindWechat() {
      const opts = optionsRef.current
      const title = t('commonChatKit.account.bindWechat')
      if (opts.isNarrow()) {
        let closePage = () => {}
        const stacked = opts.pushNarrowFormPage({
          title,
          body: BsAiChatBindWechatDialog,
          bodyProps: {
            deps: opts.wechatBindDeps,
            onBound: () => {
              void onBoundSuccess()
              closePage()
            },
          },
        })
        if (stacked) {
          closePage = stacked.close
          return
        }
      }
      showAiChatBindWechatDialog({
        title,
        deps: opts.wechatBindDeps,
        onBound: () => {
          void onBoundSuccess()
        },
      })
    }

    async function onLogin() {
      const ok = await optionsRef.current.openPhoneLoginDialog()
      if (ok) await syncAccountAfterAuthChange()
    }

    async function onLogout() {
      const ok = await showConfirm(
        t('commonChatKit.account.logoutConfirm'),
        t('commonChatKit.account.logoutTitle'),
        t('commonChatKit.account.logoutAction'),
        t('commonChatKit.account.cancel'),
      )
      if (!ok) return
      const opts = optionsRef.current
      await clearAuthTokens()
      opts.trackLogout()
      await opts.refreshCurrentUser()
      await opts.refreshPointsBalance()
      showMessage(t('commonChatKit.account.logoutSuccess'), 'success')
      opts.close()
    }

    async function onCloseAccount() {
      if (!isLoggedIn || closingAccount) return
      const ok = await showConfirm(
        t('commonChatKit.account.closeAccountConfirm'),
        t('commonChatKit.account.closeAccountTitle'),
        t('commonChatKit.account.closeAccountAction'),
        t('commonChatKit.account.cancel'),
      )
      if (!ok) return
      const opts = optionsRef.current
      setClosingAccount(true)
      try {
        await opts.closeMe()
        await clearAuthTokens()
        opts.trackLogout()
        await opts.refreshCurrentUser()
        await opts.refreshPointsBalance()
        showMessage(t('commonChatKit.account.closeAccountSuccess'), 'success')
        opts.close()
      } catch (e) {
        showMessage(
          (e as Error)?.message || t('commonChatKit.account.closeAccountFailed'),
          'error',
        )
      } finally {
        setClosingAccount(false)
      }
    }

    return {
      displayName,
      avatarUploading,
      closingAccount,
      isLoggedIn,
      accountPanelKey,
      showWechatBind,
      phoneBindLabel,
      phoneBindIcon,
      phoneBindAriaLabel,
      wechatBindLabel,
      wechatBindIcon,
      wechatBindAriaLabel,
      openAvatarCropper,
      openBindPhone,
      openBindWechat,
      onLogin,
      onLogout,
      onCloseAccount,
      syncAccountAfterAuthChange,
    }
  }
}