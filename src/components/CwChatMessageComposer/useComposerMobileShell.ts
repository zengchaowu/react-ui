/**
 * 微信式移动端底栏的状态机：辅助面板（表情 / 更多）、虚拟键盘 inset、语音模式互斥。
 *
 * 依赖注入项：isMobileShell / disabled / 工具栏项 / 待传附件开关与文案 / 输入框与壳实例 ref，
 * 以及父组件的回调与文件选择入口（由父组件提供具体实现）。
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import type { RefObject } from 'react'
import type {
  CwChatMessageComposerMobileAccessoryPanel,
  CwChatMessageComposerMobileMoreItem,
} from '@zengchaowu/ui-shared/components/CwChatMessageComposer/types'
import type { CwMessageInputExpose } from '../CwMessageInput/types'
import type { CwChatMessageComposerMobileShellHandle } from './types'
import { syncVirtualKeyboardOpenState } from '../../lib/virtualKeyboard'

/**
 * 待传附件工具栏项 key；`toolbar-files-picked` 不在 Composer 内向上透传该 key。
 * 与 shared 的 `CODE_WORKSPACE_PENDING_ATTACHMENT_TOOL_KEY` 是同一个协议值。
 */
export const CW_CHAT_COMPOSER_PENDING_ATTACHMENT_TOOLBAR_KEY =
  '__cw_composer_pending_attachment__'

/** 失焦后延迟收起键盘 inset：点表情按钮会先 blur 再开面板，立刻收会闪一下 */
const MOBILE_KEYBOARD_CLEAR_DELAY_MS = 250

/** 「更多」面板里直接进文件选择器的固定 key */
const MOBILE_FILE_TOOL_KEYS = new Set(['file', 'image'])

export interface UseComposerMobileShellOptions {
  /** 微信式底栏（`mobileCompactLayout` 或业务传入 min/max rows） */
  isMobileShell: boolean
  disabled: boolean
  stopReplyActive?: boolean
  /** 受控面板（等价 `v-model:mobileAccessoryPanel`） */
  panelProp?: CwChatMessageComposerMobileAccessoryPanel
  onPanelChange?: (panel: CwChatMessageComposerMobileAccessoryPanel) => void
  /** 是否注入「添加附件」入口 */
  pendingAttachmentVisible: boolean
  /** 「添加附件」的文案 */
  pendingAttachmentLabel: string
  morePanelItems: CwChatMessageComposerMobileMoreItem[]
  morePanelExtraItems?: CwChatMessageComposerMobileMoreItem[]
  /** 该工具项是否是「打开文件选择」 */
  hasFilePickerTool: (key: string) => boolean
  messageInputRef: RefObject<CwMessageInputExpose | null>
  mobileShellRef: RefObject<CwChatMessageComposerMobileShellHandle | null>
  onExpressionPanelOpen?: () => void
  onVoiceModeChange?: (active: boolean) => void
  onToolbarTap: (key: string) => void
  openAttachmentPicker: () => void
  openToolbarFilePicker: (toolKey: string) => void
}

export function useComposerMobileShell(options: UseComposerMobileShellOptions) {
  const {
    isMobileShell,
    disabled,
    stopReplyActive = false,
    panelProp,
    onPanelChange,
    pendingAttachmentVisible,
    pendingAttachmentLabel,
    morePanelItems,
    morePanelExtraItems,
    hasFilePickerTool,
    messageInputRef,
    mobileShellRef,
    onExpressionPanelOpen,
    onVoiceModeChange,
    onToolbarTap,
    openAttachmentPicker,
    openToolbarFilePicker,
  } = options

  const [mobileAccessoryPanel, setMobileAccessoryPanelState] =
    useState<CwChatMessageComposerMobileAccessoryPanel>(panelProp ?? 'none')
  const mobileAccessoryPanelRef = useRef(mobileAccessoryPanel)
  mobileAccessoryPanelRef.current = mobileAccessoryPanel

  useEffect(() => {
    if (panelProp == null) return
    setMobileAccessoryPanelState(panelProp)
  }, [panelProp])

  const keyboardClearTimerRef = useRef<number | null>(null)

  function setMobileAccessoryPanel(panel: CwChatMessageComposerMobileAccessoryPanel) {
    if (mobileAccessoryPanelRef.current === panel) return
    mobileAccessoryPanelRef.current = panel
    setMobileAccessoryPanelState(panel)
    onPanelChange?.(panel)
  }

  function syncKeyboardInset(open: boolean) {
    if (!isMobileShell) return
    syncVirtualKeyboardOpenState(open)
  }

  function scheduleClearKeyboardInset() {
    if (keyboardClearTimerRef.current != null) {
      window.clearTimeout(keyboardClearTimerRef.current)
    }
    keyboardClearTimerRef.current = window.setTimeout(() => {
      if (mobileAccessoryPanelRef.current === 'emoji') return
      syncKeyboardInset(false)
    }, MOBILE_KEYBOARD_CLEAR_DELAY_MS)
  }

  useEffect(
    () => () => {
      if (keyboardClearTimerRef.current != null) {
        window.clearTimeout(keyboardClearTimerRef.current)
      }
    },
    [],
  )

  function closeMobileAccessoryPanel() {
    setMobileAccessoryPanel('none')
  }

  function blurMobileEditor() {
    messageInputRef.current?.getEditor()?.commands.blur()
  }

  function onMobileEditorFocus() {
    if (!isMobileShell) return
    if (keyboardClearTimerRef.current != null) {
      window.clearTimeout(keyboardClearTimerRef.current)
    }
    // 表情输入模式：程序化 focus（选表情）不关闭面板；用户点输入区走 editor-pointerdown
    if (mobileAccessoryPanelRef.current === 'emoji') return
    syncKeyboardInset(true)
    closeMobileAccessoryPanel()
  }

  function onMobileEditorBlur() {
    if (!isMobileShell) return
    scheduleClearKeyboardInset()
  }

  function onMobileEditorPointerDown() {
    if (!isMobileShell) return
    if (mobileAccessoryPanelRef.current !== 'emoji') return
    closeMobileAccessoryPanel()
    requestAnimationFrame(() => {
      messageInputRef.current?.getEditor()?.commands.focus()
    })
  }

  function toggleMobileEmojiPanel() {
    if (disabled) return
    const opening = mobileAccessoryPanelRef.current !== 'emoji'
    if (opening) {
      mobileShellRef.current?.exitVoiceMode()
      blurMobileEditor()
      syncKeyboardInset(false)
      onExpressionPanelOpen?.()
    }
    setMobileAccessoryPanel(opening ? 'emoji' : 'none')
  }

  function toggleMobileMorePanel() {
    if (disabled) return
    const opening = mobileAccessoryPanelRef.current !== 'more'
    if (opening) blurMobileEditor()
    setMobileAccessoryPanel(opening ? 'more' : 'none')
  }

  function onMobileSendClick() {
    if (disabled) return
    closeMobileAccessoryPanel()
    messageInputRef.current?.submit()
  }

  function onMobileVoiceModeChange(active: boolean) {
    if (active) closeMobileAccessoryPanel()
    onVoiceModeChange?.(active)
  }

  function onMobileMorePanelSelect(toolKey: string) {
    closeMobileAccessoryPanel()
    if (toolKey === CW_CHAT_COMPOSER_PENDING_ATTACHMENT_TOOLBAR_KEY) {
      openAttachmentPicker()
      return
    }
    if (MOBILE_FILE_TOOL_KEYS.has(toolKey) || hasFilePickerTool(toolKey)) {
      openToolbarFilePicker(toolKey)
      return
    }
    onToolbarTap(toolKey)
  }

  /** 停用、AI 流式回复开始时收起面板，避免底栏停在表情 / 更多上 */
  useEffect(() => {
    if (disabled) closeMobileAccessoryPanel()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [disabled])

  useEffect(() => {
    if (!stopReplyActive) return
    closeMobileAccessoryPanel()
    mobileShellRef.current?.exitVoiceMode()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stopReplyActive])

  const mobileMorePanelItemsResolved = useMemo((): CwChatMessageComposerMobileMoreItem[] => {
    const items: CwChatMessageComposerMobileMoreItem[] = [...morePanelItems]
    if (pendingAttachmentVisible) {
      items.push({
        key: CW_CHAT_COMPOSER_PENDING_ATTACHMENT_TOOLBAR_KEY,
        label: pendingAttachmentLabel,
        icon: 'common--action--link-line',
      })
    }
    for (const item of morePanelExtraItems ?? []) {
      if (!items.some((i) => i.key === item.key)) items.push(item)
    }
    return items
  }, [morePanelItems, morePanelExtraItems, pendingAttachmentVisible, pendingAttachmentLabel])

  return {
    mobileAccessoryPanel,
    /** 命令式句柄读当前面板用；state 在事件回调里是快照 */
    mobileAccessoryPanelRef,
    mobileEmojiActive: mobileAccessoryPanel === 'emoji',
    mobileMoreActive: mobileAccessoryPanel === 'more',
    mobileMorePanelItemsResolved,
    closeMobileAccessoryPanel,
    blurMobileEditor,
    onMobileEditorFocus,
    onMobileEditorBlur,
    onMobileEditorPointerDown,
    toggleMobileEmojiPanel,
    toggleMobileMorePanel,
    onMobileSendClick,
    onMobileVoiceModeChange,
    onMobileMorePanelSelect,
  }
}