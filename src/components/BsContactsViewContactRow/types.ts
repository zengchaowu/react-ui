import type { ImContact } from '@zengchaowu/shared/types/im-contact'

export interface BsContactsViewContactRowProps {
  contact: ImContact
  label: string
  avatarUrl?: string
  selected?: boolean
  /** 多选模式：选中时在右侧展示勾选图标 */
  showSelectIndicator?: boolean
  /** 会话设置「添加成员」等紧凑列表 */
  density?: 'default' | 'compact'
  /** 等价 Vue `@click` */
  onClick?: () => void
}