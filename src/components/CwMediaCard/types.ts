import type { HTMLAttributes, ReactNode } from 'react'

export interface CwMediaCardProps
  extends Omit<HTMLAttributes<HTMLDivElement>, 'title' | 'children'> {
  /** 卡片标题（单行省略，完整文本挂在 title 属性上） */
  title: string
  /** 选中态：品牌色描边 */
  selected?: boolean
  /** 不可点击时使用默认光标，同时移除键盘激活行为 */
  clickable?: boolean
  /** 预览区主体（缩略图 / 封面），对应 Vue `#thumbnail` */
  thumbnailSlot?: ReactNode
  /** 预览区整块浮层（如悬停操作按钮），对应 Vue `#overlay` */
  overlaySlot?: ReactNode
  /** 预览区右上角浮层（如收藏星标），对应 Vue `#corner` */
  cornerSlot?: ReactNode
  /** 标题右侧附加内容（如类型徽标），对应 Vue `#title-extra` */
  titleExtraSlot?: ReactNode
  /** 标题下方的元信息行，对应 Vue `#meta` */
  metaSlot?: ReactNode
}

export interface CwMediaCardSlots {
  /** 预览区主体（缩略图 / 封面） */
  thumbnail?: ReactNode
  /** 预览区整块浮层（如悬停操作按钮） */
  overlay?: ReactNode
  /** 预览区右上角浮层（如收藏星标） */
  corner?: ReactNode
  /** 标题右侧附加内容（如类型徽标） */
  'title-extra'?: ReactNode
  /** 标题下方的元信息行 */
  meta?: ReactNode
}