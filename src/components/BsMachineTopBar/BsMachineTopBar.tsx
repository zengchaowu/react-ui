import type { CSSProperties } from 'react'
import './BsMachineTopBar.css'
import { useGameText } from '../../i18n/domains/game'
import BsGameAmount from '../BsGameAmount/BsGameAmount'
import type { BsMachineTopBarHistoryItem, BsMachineTopBarProps } from './types'

/**
 * 万人机台顶部条：局号 / 状态 / 积分 + 一条可横滑的开奖记录。
 * 皮肤差异（边框图、配色）由宿主通过 --bs-mtbar-* 变量覆盖，组件本身不绑定玩法。
 */
export default function BsMachineTopBar({
  roundNo = 0,
  title = '',
  statusText,
  urgent = false,
  chips = null,
  history = [],
  historyTitle,
  emptyText = '',
  barExtra,
  actions,
  historyItem,
}: BsMachineTopBarProps) {
  const t = useGameText()

  const historyTitleText = historyTitle ?? t('game.topBar.historyTitle')

  const roundLabel = roundNo > 0 ? t('game.topBar.round', { round: roundNo }) : title

  const items = history ?? []

  function itemTitle(item: BsMachineTopBarHistoryItem) {
    if (item.title) return item.title
    return t('game.topBar.itemTitle', {
      round: item.round,
      name: item.name ? ` · ${item.name}` : '',
    })
  }

  return (
    <div className="bs-mtbar">
      <div className="bs-mtbar__bar">
        {roundLabel ? <span className="bs-mtbar__round">{roundLabel}</span> : null}
        <span
          className={['bs-mtbar__status', urgent ? 'is-urgent' : '']
            .filter(Boolean)
            .join(' ')}
        >
          {statusText}
        </span>
        {barExtra}
        <span className="bs-mtbar__balance">
          {t('game.topBar.points')}
          <b>{chips != null ? <BsGameAmount value={chips} /> : '-'}</b>
        </span>
        {actions}
      </div>

      {items.length || emptyText ? (
        <div className="bs-mtbar__history">
          <span className="bs-mtbar__history-title">{historyTitleText}</span>
          <div className="bs-mtbar__history-list">
            {items.map((item, index) => (
              <span
                key={item.key ?? `${item.round}-${index}`}
                className={['bs-mtbar-hist', item.special ? 'is-special' : '']
                  .filter(Boolean)
                  .join(' ')}
                style={item.style as CSSProperties}
                title={itemTitle(item)}
              >
                {historyItem ? (
                  historyItem({ item })
                ) : item.icon ? (
                  <img
                    className={item.iconClass}
                    style={item.iconStyle as CSSProperties}
                    src={item.icon}
                    alt=""
                    draggable="false"
                  />
                ) : (
                  <i>{item.label ?? '—'}</i>
                )}
              </span>
            ))}
            {!items.length && emptyText ? (
              <span className="bs-mtbar__history-empty">{emptyText}</span>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  )
}