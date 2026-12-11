import { CwIcon } from '../CwIcon'
import brandLogoUrl from '../../../../shared/assets/logo-colorful.svg'
import BsAiChatNewSessionBar from '../BsAiChatNewSessionBar/BsAiChatNewSessionBar'
import { useAiChatListText } from '../../i18n/domains/aiChatList'

export interface BsAiChatSessionListHeaderProps {
  /** sheet 抽屉内隐藏收起侧栏 */
  variant?: 'aside' | 'sheet'
  iconBtnClass: string
  /** 打开福利中心 */
  onWelfare?: () => void
  /** 打开搜索 */
  onSearch?: () => void
  /** 收起侧栏 */
  onCollapse?: () => void
  /** 新建会话 */
  onCreate?: () => void
}

/** 会话列表头部：品牌 + 福利 / 搜索 / 收起 + 新建会话 */
export default function BsAiChatSessionListHeader({
  variant = 'aside',
  iconBtnClass,
  onWelfare,
  onSearch,
  onCollapse,
  onCreate,
}: BsAiChatSessionListHeaderProps) {
  const t = useAiChatListText()

  return (
    <>
      <header className="flex min-h-[3.25rem] shrink-0 items-center justify-between gap-2 px-3 py-2">
        <div
          className="flex min-w-0 items-center gap-2 text-base font-semibold tracking-tight text-[var(--text-color-primary)]"
          aria-label={t('aiChatList.brand.name')}
        >
          <img
            src={brandLogoUrl}
            alt=""
            width="24"
            height="24"
            className="h-6 w-6 shrink-0 object-contain"
          />
          <span className="min-w-0 truncate">{t('aiChatList.brand.name')}</span>
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            className={iconBtnClass}
            aria-label={t('aiChatList.sessionHeader.welfare')}
            title={t('aiChatList.sessionHeader.welfare')}
            onClick={onWelfare}
          >
            <CwIcon name="common--commerce--gift-line" prefix="icon" size={1.125} />
          </button>
          <button
            type="button"
            className={iconBtnClass}
            aria-label={t('aiChatList.search.ariaLabel')}
            onClick={onSearch}
          >
            <CwIcon name="common--action--search-line" prefix="icon" size={1.125} />
          </button>
          {variant === 'aside' ? (
            <button
              type="button"
              className={iconBtnClass}
              aria-label={t('aiChatList.sessionHeader.collapse')}
              onClick={onCollapse}
            >
              <CwIcon
                name="common--layout--left-filled"
                prefix="icon"
                mode="symbol"
                size={1.125}
              />
            </button>
          ) : null}
        </div>
      </header>

      <div className="shrink-0 px-3 pb-3 pt-2">
        <BsAiChatNewSessionBar onClick={onCreate} />
      </div>
    </>
  )
}