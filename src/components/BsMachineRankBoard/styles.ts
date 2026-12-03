import type { BsMachineRankBoardStyles } from '@zengchaowu/ui-shared/components/BsMachineRankBoard/types'
import type { ChipTier } from '@zengchaowu/shared/functions/game/betting/machineRank'
import { INTERACTIVE_FOCUS_CLASS } from '@zengchaowu/ui-shared/functions/ui/focusStyles'

/** 投注排行侧栏与收起态竖签的 Tailwind class 契约 */
export const machineRankBoardBase: BsMachineRankBoardStyles = {
  root: 'fixed top-1/2 right-0 z-[var(--z-index-float)] -translate-y-1/2',
  tab: `flex w-[1.9rem] cursor-pointer select-none flex-col items-center gap-[0.22rem] rounded-l-[0.6rem] border border-r-0 border-[var(--warning-color-4)] bg-[var(--scrim-base)] py-[0.4rem] text-[var(--warning-color-5)] ${INTERACTIVE_FOCUS_CLASS}`,
  tabIconStack: 'flex flex-col items-center gap-[0.1rem]',
  tabLabel: 'text-[0.55rem] tracking-[0.12em] [writing-mode:vertical-rl]',
  miniAvatar: 'h-[1.1rem] w-[1.1rem] overflow-hidden rounded-full',
  panel:
    'absolute top-1/2 right-0 flex h-[min(17rem,62vh)] w-[min(13rem,70vw)] flex-col overflow-hidden rounded-l-[0.8rem] border border-r-0 border-[var(--warning-color-4)] bg-[var(--scrim-base)] text-[var(--text-color-anti)] transition-[transform,opacity] duration-200 ease-out',
  panelClosed: 'pointer-events-none translate-x-full opacity-0',
  panelOpen: 'pointer-events-auto translate-x-0 opacity-100',
  head:
    'flex items-start justify-between gap-[0.5rem] border-b border-[color-mix(in_srgb,var(--warning-color-5)_18%,transparent)] px-[0.7rem] pb-[0.45rem] pt-[0.55rem]',
  titles: 'flex min-w-0 flex-col gap-[0.12rem]',
  title: 'text-[0.78rem] tracking-[0.1em] text-[var(--warning-color-5)]',
  sub: 'whitespace-nowrap text-[0.56rem] text-[var(--text-color-anti)] opacity-70',
  closeButton: `flex h-[1.2rem] w-[1.2rem] shrink-0 cursor-pointer items-center justify-center rounded-full border border-[color-mix(in_srgb,var(--warning-color-5)_35%,transparent)] bg-[color-mix(in_srgb,var(--warning-color-5)_10%,transparent)] text-[0.8rem] leading-none text-[var(--warning-color-5)] ${INTERACTIVE_FOCUS_CLASS}`,
  list:
    'flex min-h-0 flex-1 list-none flex-col gap-[0.1rem] overflow-y-auto px-[0.4rem] py-[0.3rem] [scrollbar-width:none]',
  row: 'grid grid-cols-[0.95rem_1.35rem_minmax(0,1fr)_3rem] items-center gap-[0.3rem] rounded-[0.4rem] px-[0.25rem] py-[0.24rem] text-[0.66rem]',
  rowMe: 'bg-[color-mix(in_srgb,var(--warning-color-5)_14%,transparent)]',
  no: 'inline-flex h-[0.95rem] w-[0.95rem] items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--text-color-anti)_8%,transparent)] text-[0.5rem] text-[var(--text-color-anti)] opacity-70',
  noTop1: 'inline-flex h-[0.95rem] w-[0.95rem] items-center justify-center rounded-full bg-[var(--warning-color-5)] text-[0.5rem] text-[var(--warning-color-7)]',
  noTop2: 'inline-flex h-[0.95rem] w-[0.95rem] items-center justify-center rounded-full bg-[var(--bg-color-secondarycomponent)] text-[0.5rem] text-[var(--text-color-primary)]',
  noTop3: 'inline-flex h-[0.95rem] w-[0.95rem] items-center justify-center rounded-full bg-[var(--warning-color-4)] text-[0.5rem] text-[var(--warning-color-7)]',
  avatar: 'h-[1.35rem] w-[1.35rem]',
  name: 'flex min-w-0 items-center gap-[0.16rem] overflow-hidden text-ellipsis whitespace-nowrap',
  meTag:
    'ml-[0.16rem] rounded-[0.2rem] bg-[color-mix(in_srgb,var(--warning-color-5)_20%,transparent)] px-[0.16rem] text-[0.48rem] not-italic text-[var(--warning-color-5)]',
  tag: 'shrink-0 rounded-[0.18rem] bg-[color-mix(in_srgb,var(--text-color-anti)_10%,transparent)] px-[0.14rem] text-[0.44rem] not-italic leading-[1.5] text-[var(--text-color-anti)] opacity-70',
  tagHot:
    'shrink-0 rounded-[0.18rem] bg-[color-mix(in_srgb,var(--warning-color-5)_18%,transparent)] px-[0.14rem] text-[0.44rem] not-italic leading-[1.5] text-[var(--warning-color-5)] opacity-100',
  bet: 'text-right text-[0.62rem] text-[var(--warning-color-3)]',
  empty: 'm-0 pb-[0.8rem] pt-[0.5rem] text-center text-[0.56rem] text-[var(--text-color-anti)] opacity-50',
  flyChip:
    'fixed z-[var(--z-index-toast)] flex h-[0.9rem] w-[0.9rem] items-center justify-center rounded-full border border-[var(--text-color-anti)] text-[0.46rem] font-extrabold not-italic leading-none pointer-events-none will-change-transform',
}

/** 飞筹码各档位的背景（radial-gradient 内联使用，只用语义 token） */
const CHIP_TIER_BACKGROUNDS: Record<ChipTier, string> = {
  十: 'radial-gradient(circle at 34% 28%, var(--bg-color-secondarycomponent), var(--text-color-secondary) 70%)',
  百: 'radial-gradient(circle at 34% 28%, var(--warning-color-3), var(--warning-color-6) 72%)',
  千: 'radial-gradient(circle at 34% 28%, var(--brand-color-2), var(--brand-color-6) 72%)',
  万: 'radial-gradient(circle at 34% 28%, var(--brand-color-1), var(--brand-color-7) 72%)',
  亿: 'radial-gradient(circle at 34% 28%, var(--error-color-2), var(--error-color-6) 72%)',
  兆: 'radial-gradient(circle at 34% 28%, var(--warning-color-2), var(--warning-color-5) 55%, var(--warning-color-7) 100%)',
}

/** 按档位取飞筹码背景 */
export function resolveChipTierBackground(tier: ChipTier): string {
  return CHIP_TIER_BACKGROUNDS[tier]
}

/**
 * 浅色底的档位（需要用深金色文字）：档位是 shared 的协议值，不翻译。
 */
const LIGHT_CHIP_TIERS: ChipTier[] = [
  '百', // i18n-ignore: shared ChipTier 协议值
  '兆', // i18n-ignore: shared ChipTier 协议值
]

/** 按档位取飞筹码文字色（浅色底用深金，深色底用反白） */
export function resolveChipTierTextColor(tier: ChipTier): string {
  return LIGHT_CHIP_TIERS.includes(tier) ? 'var(--warning-color-7)' : 'var(--text-color-anti)'
}