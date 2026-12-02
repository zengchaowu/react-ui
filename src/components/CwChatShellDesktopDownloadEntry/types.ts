export interface CwChatShellDesktopDownloadEntryProps {
  /** 客户端平台名（如「Windows」）；为空时回退 i18n 的桌面版文案 */
  platformLabel?: string
  /** 下载中：禁用按钮并展示 loading */
  busy?: boolean
  /** 对应 Vue `click` */
  onClick?: () => void
}