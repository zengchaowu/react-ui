import type { RedEnvelopeClaimRow } from '../BsChatRedEnvelopeDetailPanel/types'

export type { RedEnvelopeClaimRow }

export interface BsChatRedEnvelopeClaimListProps {
  rows: RedEnvelopeClaimRow[]
  loading?: boolean
}