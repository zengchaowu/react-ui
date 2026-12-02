import { useGameText } from '../../i18n/domains/game'
import './BsGameTableHandDock.css'
import BsCardHandRow from '../BsCardHandRow/BsCardHandRow'
import BsGameAmount from '../BsGameAmount/BsGameAmount'
import BsGameRoundActionBar from '../BsGameRoundActionBar/BsGameRoundActionBar'
import type { BsPlayingCardData } from '../BsPlayingCard/types'
import type { BsGameTableHandDockProps } from './types'

/**
 * 牌桌底部手牌坞：信息行（头像 / 昵称 / 徽标 / 积分 / 提示）、操作行、手牌行三段固定高度，
 * 切换玩法时牌桌高度不跳动。只负责展示与交互，提交由宿主监听 onAction / onToggle / onSelectKeys。
 */
export default function BsGameTableHandDock({
  me,
  cards,
  actions = [],
  showActions = false,
  loading = false,
  selectable = false,
  selectedKeys = [],
  cardKeyFn,
  cardDomUid,
  resolveDragKeys,
  hint = '',
  pendingText = '',
  elementRegistry,
  onAction,
  onToggle,
  onSelectKeys,
}: BsGameTableHandDockProps) {
  const t = useGameText()

  const initial =
    (me?.name ?? t('game.table.you')).trim().slice(0, 1) || t('game.table.you')

  if (!me) return null

  return (
    <div className="bs-gt-dock">
      <div className="bs-gt-dock__info">
        <div className="bs-gt-self">
          <span className="bs-gt-self__avatar">
            {me.avatar ? (
              <img src={me.avatar} alt="" />
            ) : (
              <span className="bs-gt-self__initial">{initial}</span>
            )}
          </span>
          <span className="bs-gt-self__name">
            {me.name ?? t('game.table.you')}
          </span>
          {me.badge ? <span className="bs-gt-self__badge">{me.badge}</span> : null}
        </div>
        {me.chips != null ? (
          <span className="bs-gt-self__chips">
            <BsGameAmount value={me.chips} />
          </span>
        ) : null}
        <span className="bs-gt-dock__hint">{hint || me.status}</span>
      </div>

      <div className="bs-gt-dock__actions">
        {showActions && actions.length ? (
          <BsGameRoundActionBar
            actions={actions}
            loading={loading}
            onAction={(key) => onAction?.(key)}
          />
        ) : (
          <span className="bs-gt-dock__placeholder">
            {hint || t('game.table.waitingOthers')}
          </span>
        )}
      </div>

      <div className="bs-gt-dock__cards">
        {pendingText ? (
          <p className="bs-gt-dock__pending">{pendingText}</p>
        ) : null}
        <BsCardHandRow
          cards={cards}
          layout="fan"
          mini
          selectable={selectable}
          selectedKeys={selectedKeys}
          cardKeyFn={cardKeyFn}
          resolveCardDomUid={cardDomUid}
          resolveDragKeys={resolveDragKeys}
          elementRegistry={elementRegistry}
          onToggle={(card) => onToggle?.(card)}
          onSelectKeys={(keys) => onSelectKeys?.(keys)}
        />
      </div>
    </div>
  )
}