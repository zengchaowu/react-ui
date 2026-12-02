import { createElement } from 'react'
import { showCwToast } from '../components/CwToast/showCwToast'
import { showDynamicDialog } from '../components/CwDynamicDialog/showDynamicDialog'
import { translateCwText } from '../i18n'
// 副作用：注册 codeWorkspace 域文案（本模块不在组件内，只能走 translateCwText）
import '../i18n/domains/codeWorkspace'

/** 通用权限引导覆盖的权限类型 */
export type NativePermissionKind = 'camera' | 'microphone' | 'notifications'

/** granted 已授权；denied 未授权可再弹框；deniedAlways 已永久拒绝；prompt 尚未申请 */
export type NativePermissionState = 'granted' | 'denied' | 'deniedAlways' | 'prompt'

/** 原生权限能力：查询 / 申请运行时权限 + 跳转应用设置 */
export interface NativePermissionGuide {
  check(kind: NativePermissionKind): Promise<NativePermissionState>
  request(kind: NativePermissionKind): Promise<NativePermissionState>
  openSettings(): Promise<void>
}

/** createUseNativePermissionGuide 依赖项 */
export interface CreateUseNativePermissionGuideOptions {
  /** 获取当前壳的原生权限能力；返回 undefined 时退回文案提示 */
  getPermissionGuide: () => NativePermissionGuide | undefined
  /** 覆盖默认引导文案 */
  copy?: Partial<Record<NativePermissionKind, { title: string; reason: string }>>
}

/**
 * 默认权限引导文案。
 *
 * 用 getter 读取当前语言，保证 `translateCwText` 在语言切换后仍返回对应文案
 * （Vue 版为写死中文的常量，React 版按项目 i18n 规范改为文案域取词）。
 */
export const DEFAULT_NATIVE_PERMISSION_COPY: Record<
  NativePermissionKind,
  { title: string; reason: string }
> = {
  camera: {
    get title() {
      return translateCwText('codeWorkspace.permissionGuide.cameraTitle')
    },
    get reason() {
      return translateCwText('codeWorkspace.permissionGuide.cameraReason')
    },
  },
  microphone: {
    get title() {
      return translateCwText('codeWorkspace.permissionGuide.microphoneTitle')
    },
    get reason() {
      return translateCwText('codeWorkspace.permissionGuide.microphoneReason')
    },
  },
  notifications: {
    get title() {
      return translateCwText('codeWorkspace.permissionGuide.notificationsTitle')
    },
    get reason() {
      return translateCwText('codeWorkspace.permissionGuide.notificationsReason')
    },
  },
}

interface NativePermissionGuideBodyProps {
  title: string
  reason: string
  onCancel: () => void
  onConfirm: () => void
}

/**
 * 引导框内容（命令式弹窗，无 Context 继承，文案直接取当前语言）。
 */
function NativePermissionGuideBody(props: NativePermissionGuideBodyProps) {
  return createElement(
    'div',
    { className: 'flex flex-col gap-2 px-4 pb-4 pt-5' },
    [
      createElement(
        'div',
        {
          key: 'title',
          className: 'text-base font-semibold text-[var(--text-color-primary)]',
        },
        props.title,
      ),
      createElement(
        'div',
        {
          key: 'reason',
          className: 'text-sm leading-relaxed text-[var(--text-color-secondary)]',
        },
        props.reason,
      ),
      createElement('div', { key: 'actions', className: 'mt-2 flex gap-2.5' }, [
        createElement(
          'button',
          {
            key: 'cancel',
            type: 'button',
            className:
              'h-10 flex-1 cursor-pointer rounded-lg border border-[var(--border-color)] bg-transparent text-sm font-medium text-[var(--text-color-primary)]',
            onClick: props.onCancel,
          },
          translateCwText('codeWorkspace.permissionGuide.cancel'),
        ),
        createElement(
          'button',
          {
            key: 'confirm',
            type: 'button',
            className:
              'h-10 flex-1 cursor-pointer rounded-lg border-none bg-[var(--brand-color-6)] text-sm font-medium text-[var(--text-color-anti)]',
            onClick: props.onConfirm,
          },
          translateCwText('codeWorkspace.permissionGuide.goToSettings'),
        ),
      ]),
    ],
  )
}

/**
 * 通用权限引导：
 * - 有原生能力时，先查再申请，被拒后弹「去设置」引导框
 * - 没有原生能力（H5 / 旧壳）时退回一条文案提示
 */
export function createUseNativePermissionGuide(
  options: CreateUseNativePermissionGuideOptions,
) {
  /** 取单个权限的引导文案：调用方覆盖 > 默认文案 */
  function copyFor(kind: NativePermissionKind) {
    const override = options.copy?.[kind]
    const base = DEFAULT_NATIVE_PERMISSION_COPY[kind]
    return {
      title: override?.title ?? base.title,
      reason: override?.reason ?? base.reason,
    }
  }

  return function useNativePermissionGuide() {
    function openSettings(): void {
      void Promise.resolve(options.getPermissionGuide()?.openSettings()).catch(() => {
        showCwToast({
          message: translateCwText('codeWorkspace.permissionGuide.openSettingsFailed'),
          type: 'text',
        })
      })
    }

    async function showPermissionGuide(kind: NativePermissionKind): Promise<void> {
      const copy = copyFor(kind)
      if (!options.getPermissionGuide()) {
        showCwToast({ message: copy.reason, type: 'text' })
        return
      }

      await new Promise<void>((resolve) => {
        const dialog = showDynamicDialog({
          component: createElement(NativePermissionGuideBody, {
            title: copy.title,
            reason: copy.reason,
            onCancel: () => {
              dialog.close()
              resolve()
            },
            onConfirm: () => {
              dialog.close()
              openSettings()
              resolve()
            },
          }),
          config: {
            closeOnClickOutside: true,
            bodyPadding: false,
            content: { class: 'w-[min(20rem,88vw)]' },
          },
        })
      })
    }

    /**
     * 静默预申请：只弹系统权限框，不弹引导框。
     * 用于打开附件面板时提前拿到相机权限，避免点「拍摄」后系统框与文件选择相互抢焦点。
     */
    async function preflightPermission(kind: NativePermissionKind): Promise<void> {
      const guide = options.getPermissionGuide()
      if (!guide) return
      try {
        if ((await guide.check(kind)) === 'granted') return
        await guide.request(kind)
      } catch {
        // 预申请失败不影响主流程
      }
    }

    /** 确认拿到权限；拿不到就弹引导框并返回 false */
    async function ensurePermission(kind: NativePermissionKind): Promise<boolean> {
      const guide = options.getPermissionGuide()
      if (!guide) return true

      try {
        let state = await guide.check(kind)
        if (state === 'granted') return true
        state = await guide.request(kind)
        if (state === 'granted') return true
      } catch {
        // 原生能力异常不阻塞主流程，交给原有错误提示
        return true
      }

      await showPermissionGuide(kind)
      return false
    }

    return {
      preflightPermission,
      ensurePermission,
      showPermissionGuide,
      openSettings,
      isSupported: () => !!options.getPermissionGuide(),
    }
  }
}