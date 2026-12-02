import './BsChatRedEnvelopeOpenSealShape.css'

const SEAL_Y = 200
const SEAL_ARCH_Y = 152

export default function BsChatRedEnvelopeOpenSealShape() {
  return (
    <svg
      className="chat-red-envelope-open__shape"
      viewBox="0 0 320 480"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="chat-red-envelope-open-top" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" className="chat-red-envelope-open__seal-top-from" />
          <stop offset="100%" className="chat-red-envelope-open__seal-top-to" />
        </linearGradient>
      </defs>
      {/* 红包上盖（袋身） */}
      <rect x="0" y="0" width="320" height={SEAL_Y} fill="url(#chat-red-envelope-open-top)" />
      {/* 下盖 + 封口：上缘为向上拱起的弧线（微信 ∩ 形） */}
      <path
        className="chat-red-envelope-open__seal-base"
        d={`M 0 ${SEAL_Y} C 80 ${SEAL_ARCH_Y}, 240 ${SEAL_ARCH_Y}, 320 ${SEAL_Y} L 320 480 L 0 480 Z`}
      />
      <path
        className="chat-red-envelope-open__seal-stroke"
        fill="none"
        strokeWidth="1"
        d={`M 0 ${SEAL_Y} C 80 ${SEAL_ARCH_Y}, 240 ${SEAL_ARCH_Y}, 320 ${SEAL_Y}`}
      />
    </svg>
  )
}