/**
 * 页面级快捷键（React 绑定）。
 *
 * 按键分支在 ui-shared 的 `shell/docWindowShortcuts`，这里只把最新一次渲染的
 * 状态塞进 ref（全局监听只注册一次），并把同步状态提示翻成提示条。
 */
import { useEffect, useRef } from 'react'
import type { DocEditorCommand } from '@zengchaowu/shared/functions/editor/doc/docEditorCommands'
import type { BsDocumentEditorState } from '@zengchaowu/ui-shared/components/BsDocumentEditor/types'
import {
  handleDocWindowKeydown,
  type DocSaveNoticeKind,
} from '@zengchaowu/ui-shared/components/BsDocumentEditor/shell/docWindowShortcuts'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'
import { showMessage } from '../../utils/appMessage'

/** 页面级快捷键依赖 */
export interface DocEditorWindowShortcutsOptions {
  /** 嵌入模式（表格单元格里的迷你编辑器）不接管页面快捷键 */
  embedded: boolean
  state: BsDocumentEditorState
  readonly: boolean
  execute: (command: DocEditorCommand) => void
}

/** 页面级快捷键：只在非嵌入模式挂到 window 捕获阶段 */
export function useDocEditorWindowShortcuts(options: DocEditorWindowShortcutsOptions) {
  const t = useCommonDocEditorText()
  const latest = useRef(options)
  latest.current = options

  useEffect(() => {
    if (options.embedded) return
    function notify(kind: DocSaveNoticeKind) {
      if (kind === 'offline') showMessage(t('commonDocEditor.saveOffline'), 'error')
      else if (kind === 'pending') showMessage(t('commonDocEditor.savePending'), 'warning')
      else showMessage(t('commonDocEditor.saveSynced'), 'success')
    }
    const onKeydown = (event: KeyboardEvent) => {
      const current = latest.current
      handleDocWindowKeydown(
        {
          embedded: false,
          readonly: () => current.readonly,
          syncState: current.state.syncState,
          collabError: current.state.collabError,
          execute: current.execute,
          notify,
        },
        event,
      )
    }
    window.addEventListener('keydown', onKeydown, true)
    return () => window.removeEventListener('keydown', onKeydown, true)
  }, [options.embedded, t])
}
