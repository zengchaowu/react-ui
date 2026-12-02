import { createElement } from 'react'
import type { ImRemoteAssistPeerMachine } from '@zengchaowu/shared/types/im-remote-assist'
import { showDynamicSheet } from '../../../components/CwDynamicSheet/showDynamicSheet'
import BsRemoteAssistTargetMachineSheetContent from '../../../components/BsRemoteAssistTargetMachineSheetContent'

/**
 * 远程协助：选择对方要共享屏幕的桌面设备。
 * 对应 vue-ui `composables/chatKit/imRemoteAssist/openRemoteAssistTargetMachineSheet.ts`。
 */

export type RemoteAssistTargetMachineChoice =
  | { kind: 'pick'; machineId: string }
  | { kind: 'cancel' }

export function openRemoteAssistTargetMachineSheet(
  machines: ImRemoteAssistPeerMachine[],
): Promise<RemoteAssistTargetMachineChoice> {
  return new Promise((resolve) => {
    let settled = false
    const settle = (choice: RemoteAssistTargetMachineChoice) => {
      if (settled) return
      settled = true
      resolve(choice)
    }

    const open = showDynamicSheet({
      component: createElement(BsRemoteAssistTargetMachineSheetContent, {
        machines,
        onSelect: (machineId: string) => {
          open.close()
          settle({ kind: 'pick', machineId })
        },
        onCancel: () => {
          open.close()
          settle({ kind: 'cancel' })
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
      settle({ kind: 'cancel' })
    })
  })
}