import { CW_OVERLAY_HEADER_TITLE_IN_BAR_CLASS } from '@zengchaowu/ui-shared/constants/cwOverlayHeaderTitle'
import { showDynamicDialog } from '../CwDynamicDialog'
import { translateCwText } from '../../i18n'
import BsDocumentLinkDialogContent from './BsDocumentLinkDialogContent'

/** 返回字符串表示保存（空串表示移除），null 表示取消。 */
export function showBsDocumentLinkDialog(options: {
  initialValue?: string
  showRemove?: boolean
}): { promise: Promise<string | null>; close: () => void } {
  let instance: ReturnType<typeof showDynamicDialog> | null = null
  let settled = false
  let resolveResult: (value: string | null) => void = () => {}
  const promise = new Promise<string | null>((resolve) => {
    resolveResult = resolve
  })
  const settle = (value: string | null) => {
    if (settled) return
    settled = true
    instance?.close()
    resolveResult(value)
  }
  const component = (
    <BsDocumentLinkDialogContent
      initialValue={options.initialValue ?? 'https://'}
      showRemove={options.showRemove === true}
      onSave={settle}
      onCancel={() => settle(null)}
    />
  )
  instance = showDynamicDialog({
    component,
    config: {
      header: (
        <div className={CW_OVERLAY_HEADER_TITLE_IN_BAR_CLASS}>
          {translateCwText('commonDocEditor.linkDialogTitle')}
        </div>
      ),
      closeOnClickOutside: true,
      autofocus: true,
      confirmOnEnter: true,
      content: { class: 'w-full max-w-md min-w-0' },
    },
  })
  void instance.promise.then(() => settle(null))
  return { promise, close: () => settle(null) }
}
