export type ElectronAppUpdateUiPhase =
  | 'idle'
  | 'checking'
  | 'downloading'
  | 'ready'
  | 'applying'

/** 由应用侧注入的更新横幅状态（React 侧为普通值，非 Vue Ref） */
export interface ElectronAppUpdateFloaterState {
  phase: ElectronAppUpdateUiPhase
  nextVersion: string | null
  downloadPercent: number | null
  forceStatus: 'optional' | 'required' | 'blocked'
  bannerVisible: boolean
  dismissReadyBanner: () => void
  applyElectronUpdate: () => void | Promise<void>
}

export interface BsElectronAppUpdateFloaterProps {
  update: ElectronAppUpdateFloaterState
}