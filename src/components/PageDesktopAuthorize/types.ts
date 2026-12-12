/** 桌面端登录授权页：宿主把登录态、账号与请求方聚合成 state + actions */
export interface DesktopAuthorizePageState {
  /** 申请方名称（如「朝夕 AI 桌面端」） */
  clientName: string
  /** 当前站点域名，用于说明授权来源 */
  siteHost: string
  /** 授权账号展示名；未登录时为空 */
  accountLabel: string
  /** 是否已登录：未登录时主按钮改为「登录并授权」 */
  signedIn: boolean
  /** 正在处理授权，用于禁用按钮防重复提交 */
  busy?: boolean
}

/** 桌面端登录授权页动作 */
export interface DesktopAuthorizePageActions {
  /** 允许授权（未登录时由宿主先拉起登录） */
  allow: () => void
  /** 取消授权 */
  deny: () => void
}
