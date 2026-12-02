import type { ReactNode } from 'react'

/** 模板卡文案 */
export interface CwTemplateCardTexts {
  /** 主操作（使用模板） */
  use: string
  /** 次要操作（预览） */
  preview: string
  /** 收藏按钮 aria 文案 */
  favorite: string
  /** 取消收藏按钮 aria 文案 */
  unfavorite: string
  /** 预览图 alt（支持 {title} 占位） */
  previewAlt: string
}

export interface CwTemplateCardProps {
  /** 卡片标题（单行省略） */
  title: string
  /** 标题下方描述（单行省略） */
  description?: string
  /** 16:10 预览图地址；为空时展示空预览区 */
  previewSrc?: string
  /** 预览图 alt；为空时用 i18n 模板拼接标题 */
  previewAlt?: string
  /** 标题右侧徽标文案（如类型名） */
  badge?: string
  /** 徽标主色：文字用该色，底色为同色 8% 透明度 */
  badgeColor?: string
  /** 收藏态（由宿主控制） */
  favorited?: boolean
  /** 是否展示收藏按钮 */
  showFavorite?: boolean
  /** 创建人昵称（如有则在描述前展示头像与名字） */
  ownerName?: string
  /** 创建人头像地址 */
  ownerAvatar?: string
  /** 自定义文案，优先级高于组件库 i18n */
  texts?: Partial<CwTemplateCardTexts>
  /** 自定义预览区主体，默认渲染 previewSrc 图片（Vue `#thumbnail`） */
  thumbnailSlot?: ReactNode
  /** 元信息行右下角附加操作（Vue `#meta-extra`） */
  metaExtraSlot?: ReactNode
  /** 点击「使用」（Vue `use`） */
  onUse?: () => void
  /** 点击卡片或「预览」（Vue `preview`） */
  onPreview?: () => void
  /** 点击收藏星标（Vue `toggleFavorite`） */
  onToggleFavorite?: () => void
}

export interface CwTemplateCardSlots {
  /** 自定义预览区主体，默认渲染 previewSrc 图片 */
  thumbnail?: ReactNode
  /** 元信息行右下角附加操作 */
  'meta-extra'?: ReactNode
}