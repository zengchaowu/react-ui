export type DistributeAppPlatform = 'android' | 'ios' | 'harmony'

export interface BsDistributeAppFormValue {
  name: string
  platform: DistributeAppPlatform
  bundleId: string
  description: string
}

export interface BsDistributeAppFormDialogProps {
  /** 表单模式，默认创建 */
  mode?: 'create' | 'edit'
  /** 表单初始值 */
  initialValue?: Partial<BsDistributeAppFormValue>
  /** 已有安装包版本时禁用平台修改 */
  platformDisabled?: boolean
  /** 返回 true 表示提交成功 */
  submit: (value: BsDistributeAppFormValue) => Promise<boolean>
  /** 提交成功后回调（对应 vue 的 created 事件） */
  onCreated?: (value: BsDistributeAppFormValue) => void
  /** 取消回调 */
  onCancel?: () => void
}