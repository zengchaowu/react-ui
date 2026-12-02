/** 远程协助目标设备选择弹层内容（对应 vue-ui BsRemoteAssistTargetMachineSheetContent） */
import type { ImRemoteAssistPeerMachine } from '@zengchaowu/shared/types/im-remote-assist'

export interface BsRemoteAssistTargetMachineSheetContentProps {
  /** 对方在线的桌面设备列表 */
  machines: ImRemoteAssistPeerMachine[]
  onSelect: (machineId: string) => void
  onCancel: () => void
}

export type { ImRemoteAssistPeerMachine }