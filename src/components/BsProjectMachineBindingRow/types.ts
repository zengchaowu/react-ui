/** 机器绑定行所需字段（结构类型，避免组件库反向依赖 chat-kit） */
export interface BsProjectMachineBindingRowBinding {
  machineId: string
  machineLabel?: string | null
  localRootPath: string
  isViewerMachine?: boolean
}