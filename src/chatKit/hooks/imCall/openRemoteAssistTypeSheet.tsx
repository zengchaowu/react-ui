import { createElement } from 'react'
import type { ImRemoteAssistHostRole } from '@zengchaowu/shared/types/im-remote-assist'
import { showDynamicSheet } from '../../../components/CwDynamicSheet/showDynamicSheet'
import BsRemoteAssistTypeSheetContent from '../../../components/BsRemoteAssistTypeSheetContent'

/**
 * 远程协助：选择「请求协助」或「协助对方」。
 * 对应 vue-ui `composables/chatKit/imRemoteAssist/openRemoteAssistTypeSheet.ts`，
 * React 侧用 `showDynamicSheet` 承载已移植的 `BsRemoteAssistTypeSheetContent`。
 */

export type RemoteAssistTypeChoice = ImRemoteAssistHostRole | 'cancel'

export function openRemoteAssistTypeSheet(): Promise<RemoteAssistTypeChoice> {
  return new Promise((resolve) => {
    let settled = false
    const settle = (choice: RemoteAssistTypeChoice) => {
      if (settled) return
      settled = true
      resolve(choice)
    }

    const open = showDynamicSheet({
      component: createElement(BsRemoteAssistTypeSheetContent, {
        onSelect: (role: ImRemoteAssistHostRole) => {
          open.close()
          settle(role)
        },
        onCancel: () => {
          open.close()
          settle('cancel')
        },
      }),
      config: {
        content: {
          class:
            'relative flex w-full flex-col overflow-hidden bg-transparent shadow-none transition-transform duration-300',
        },
        body: { class: 'p-0' },
        direction: 'bottom',
        bodyPadding: false,
        closeOnClickOutside: true,
        showDragHandle: false,
        dragToClose: true,
        safeAreaInset: { bottom: true },
      },
    })

    void open.promise.then(() => {
      settle('cancel')
    })
  })
}