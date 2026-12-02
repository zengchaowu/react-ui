import type { CSSProperties } from 'react'
import { useMemo } from 'react'
import { CwAvatar } from '../CwAvatar'
import { CwButton } from '../CwButton'
import { CwIcon } from '../CwIcon'
import { CwMediaCard } from '../CwMediaCard'
import { BS_AI_CHAT_DEFAULT_AVATAR_SRC } from '../aiChat/constants'
import { useCommonDisplayText as useCwText } from '../../i18n/domains/commonDisplay'
import type { CwTemplateCardProps, CwTemplateCardTexts } from './types'

/**
 * 模板卡：16:10 预览 + 标题徽标 + 描述 + 悬停操作（预览 / 使用）+ 收藏星标。
 * 数据与动作全部通过 props 注入，适用于模板中心、收藏页、素材库等场景。
 */
export function CwTemplateCard({
  title,
  description,
  previewSrc,
  previewAlt,
  badge,
  badgeColor,
  favorited = false,
  showFavorite = true,
  ownerName,
  ownerAvatar,
  texts: textsProp,
  thumbnailSlot,
  metaExtraSlot,
  onUse,
  onPreview,
  onToggleFavorite,
}: CwTemplateCardProps) {
  const t = useCwText()

  const texts = useMemo<CwTemplateCardTexts>(
    () => ({
      use: t('commonDisplay.templateCard.use'),
      preview: t('commonDisplay.templateCard.preview'),
      favorite: t('commonDisplay.templateCard.favorite'),
      unfavorite: t('commonDisplay.templateCard.unfavorite'),
      previewAlt: t('commonDisplay.templateCard.previewAlt'),
      ...textsProp,
    }),
    // t 随语言切换返回新值，textsProp 变化时重算即可
    [textsProp, t],
  )

  const resolvedPreviewAlt =
    previewAlt || t('commonDisplay.templateCard.previewAlt', { title })

  const favoriteAriaLabel = favorited ? texts.unfavorite : texts.favorite

  /** 无主色时不渲染徽标底色，交给外部整体换肤 */
  const badgeStyle = useMemo<CSSProperties | undefined>(() => {
    if (!badgeColor) return undefined
    return { color: badgeColor, backgroundColor: `${badgeColor}14` }
  }, [badgeColor])

  /** 鼠标点击后主动失焦：避免按钮残留 focus 让悬停浮层一直显示 */
  function blurOnMouseActivate(event: Event) {
    if (!(event instanceof MouseEvent) || event.detail <= 0) return
    const target = event.target as HTMLElement | null
    target?.closest('button')?.blur()
  }

  const thumbnail =
    thumbnailSlot ??
    (previewSrc ? (
      <img
        src={previewSrc}
        alt={resolvedPreviewAlt}
        className="h-full w-full object-cover object-top"
        loading="lazy"
      />
    ) : null)

  const overlay = (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 bg-[var(--bg-color-secondarycontainer)] opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100">
      <CwButton
        appearance="neutral-outline"
        size="medium"
        className="h-9 w-40"
        onClick={(event) => {
          event.stopPropagation()
          blurOnMouseActivate(event as unknown as Event)
          onPreview?.()
        }}
      >
        {texts.preview}
      </CwButton>
      <CwButton
        type="primary"
        variant="ghost"
        size="medium"
        className="h-9 w-40"
        onClick={(event) => {
          event.stopPropagation()
          blurOnMouseActivate(event as unknown as Event)
          onUse?.()
        }}
      >
        {texts.use}
      </CwButton>
    </div>
  )

  const corner = showFavorite ? (
    <button
      type="button"
      className={[
        'absolute right-2 top-2 inline-flex h-7 w-7 items-center justify-center rounded-md border-0 bg-transparent opacity-0 transition-opacity duration-150 hover:bg-[var(--bg-color-container)] group-hover:opacity-100 group-focus-within:opacity-100',
        favorited ? 'text-amber-500' : 'text-[var(--text-color-secondary)]',
      ].join(' ')}
      aria-label={favoriteAriaLabel}
      onClick={(event) => {
        event.stopPropagation()
        blurOnMouseActivate(event as unknown as Event)
        onToggleFavorite?.()
      }}
    >
      <CwIcon
        name={favorited ? 'common--status--star-filled' : 'common--status--star-line'}
        prefix="icon"
        size={1}
      />
    </button>
  ) : null

  const titleExtra = badge ? (
    <span
      className="shrink-0 rounded px-1.5 py-0.5 text-[0.625rem] font-medium"
      style={badgeStyle}
    >
      {badge}
    </span>
  ) : null

  const meta = (
    <div className="flex min-w-0 items-center gap-1.5 text-xs text-[var(--text-color-placeholder)]">
      {ownerName ? (
        <>
          <CwAvatar
            src={ownerAvatar || undefined}
            fallbackSrc={BS_AI_CHAT_DEFAULT_AVATAR_SRC}
            text={ownerName}
            shape="circle"
            size={1}
            className="shrink-0"
          />
          <span className="max-w-[45%] shrink-0 truncate" title={ownerName}>
            {ownerName}
          </span>
        </>
      ) : null}
      {description ? (
        <span className="line-clamp-1 min-w-0 flex-1 truncate" title={description}>
          {description}
        </span>
      ) : null}
      {/* 右下角附加操作（如标签管理），由使用方注入 */}
      {metaExtraSlot}
    </div>
  )

  return (
    <CwMediaCard
      title={title}
      aria-label={title}
      onClick={() => onPreview?.()}
      thumbnailSlot={thumbnail}
      overlaySlot={overlay}
      cornerSlot={corner}
      titleExtraSlot={titleExtra}
      metaSlot={meta}
    />
  )
}

export default CwTemplateCard