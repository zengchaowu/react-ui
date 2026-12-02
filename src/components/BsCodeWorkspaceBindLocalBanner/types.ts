/** BsCodeWorkspaceBindLocalBanner 对外契约：未绑定本机目录时的引导条。 */
export interface BsCodeWorkspaceBindLocalBannerProps {
  /** 绑定动作进行中：按钮 loading */
  bindingLocal: boolean
  /** 点击「选择工作目录」（对应 Vue `pickFolder`） */
  onPickFolder?: () => void
}