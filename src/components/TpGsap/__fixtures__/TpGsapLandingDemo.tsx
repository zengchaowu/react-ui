/**
 * TpGsap `Landing` story 的页面结构。
 * 动画与回放状态全部来自 `useTpGsapLanding`，这里只做结构与事件绑定。
 */
import {
  EASE_ROWS,
  LANDING_CARDS,
  LANDING_CHAPTERS,
  LANDING_SCENES,
  REEL_MARKS,
  ROUTE_BEADS,
  ROUTE_PATH,
  TEXT_PHRASES,
} from './gsapLanding'
import type { LandingArgs } from './gsapLanding'
import { useTpGsapLanding } from './useTpGsapLanding'

export function TpGsapLandingDemo({ args }: { args: LandingArgs }) {
  const {
    rootRef,
    reelPlaying,
    reelProgress,
    reelPercent,
    reelLabel,
    reelSpeed,
    flipItems,
    flipStacked,
    scrollToPin,
    go,
    replay,
    toggleReel,
    reverseReel,
    restartReel,
    setReelSpeedRate,
    scrubReel,
    seekReel,
    nextPhrase,
    toggleFlip,
    playEases,
  } = useTpGsapLanding(args)

  return (
    <div
      ref={rootRef}
      className="relative overflow-x-hidden bg-[var(--bg-color-page)] text-[var(--text-color-primary)]"
    >
      <div className="cursor-glow pointer-events-none fixed left-0 top-0 z-30 h-72 w-72 rounded-full bg-[var(--brand-color-6)] opacity-25 blur-3xl" />

      <section className="hero relative flex min-h-screen flex-col items-center justify-center gap-12 overflow-hidden px-6 py-24 md:flex-row md:px-14">
        <div className="blob-far-scroll pointer-events-none absolute -left-24 -top-28">
          <div className="blob-far h-[28rem] w-[28rem] rounded-full bg-[var(--brand-color-6)] opacity-25 blur-3xl" />
        </div>
        <div className="blob-mid-scroll pointer-events-none absolute -right-20 top-1/4">
          <div className="blob-mid h-80 w-80 rounded-full bg-[var(--warning-color-5)] opacity-25 blur-3xl" />
        </div>
        <div className="blob-near-scroll pointer-events-none absolute bottom-24 left-1/3">
          <div className="blob-near h-36 w-36 rounded-full bg-[var(--success-color-5)] opacity-40 blur-2xl" />
        </div>
        <div
          className="pointer-events-none absolute inset-0 opacity-50"
          style={{
            backgroundImage: 'radial-gradient(var(--border-color) 1px, transparent 1px)',
            backgroundSize: '22px 22px',
          }}
        />

        <header className="hero-fade absolute left-0 right-0 top-0 z-20 flex items-center justify-between px-6 py-5 md:px-14">
          <span className="text-sm font-semibold tracking-[0.2em]">流明</span>
          <div className="flex gap-6 text-xs text-[var(--text-color-secondary)]">
            <span>产品</span>
            <span>场景</span>
            <span>关于</span>
          </div>
        </header>

        <div className="hero-copy-scroll relative z-20 w-full max-w-xl">
          <div className="hero-copy">
            <p className="hero-fade text-xs uppercase tracking-[0.22em] text-[var(--brand-color-6)]">
              Lumen / 官网动效
            </p>
            <h1 className="mt-4 text-5xl font-semibold leading-[1.05] md:text-7xl">
              <span className="block overflow-hidden">
                <span className="hero-line block">动一下鼠标</span>
              </span>
              <span className="block overflow-hidden">
                <span className="hero-line block">这一页就活了</span>
              </span>
            </h1>
            <p className="hero-fade mt-6 max-w-md text-sm leading-6 text-[var(--text-color-secondary)] md:text-base">
              鼠标分层、滚动钉住、时间轴、路径、文字、布局和缓动，核心能力在这一页里过完。
            </p>
            <div className="hero-fade mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                className="magnet rounded-full bg-[var(--brand-color-6)] px-6 py-3 text-sm text-[var(--text-color-anti)]"
                onClick={scrollToPin}
              >
                继续下滚
              </button>
            </div>
            <div className="hero-fade mt-5 flex flex-wrap gap-2">
              {LANDING_CHAPTERS.map((chapter) => (
                <button
                  key={chapter.id}
                  type="button"
                  className="rounded-full bg-[var(--bg-color-container)] px-3 py-1.5 text-xs text-[var(--text-color-secondary)]"
                  onClick={() => go(chapter.id)}
                >
                  {chapter.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="device-wrap relative z-20 w-full max-w-sm" style={{ perspective: 1000 }}>
          <div className="device-float">
            <div className="device-tilt" style={{ transformStyle: 'preserve-3d' }}>
              <div className="rounded-3xl border border-[var(--border-color)] bg-[var(--bg-color-container)] p-3">
                <div className="device-inner rounded-2xl bg-[var(--bg-color-page)] p-5">
                  <div className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[var(--error-color-5)]" />
                    <span className="h-2 w-2 rounded-full bg-[var(--warning-color-5)]" />
                    <span className="h-2 w-2 rounded-full bg-[var(--success-color-5)]" />
                  </div>
                  <p className="mt-8 text-xs text-[var(--text-color-secondary)]">实时预览</p>
                  <p className="mt-1 text-4xl font-semibold">128%</p>
                  <div className="mt-8 flex h-28 items-end gap-2">
                    <div className="h-[36%] flex-1 rounded-md bg-[var(--brand-color-4)]" />
                    <div className="h-[62%] flex-1 rounded-md bg-[var(--brand-color-5)]" />
                    <div className="h-full flex-1 rounded-md bg-[var(--brand-color-6)]" />
                    <div className="h-[48%] flex-1 rounded-md bg-[var(--brand-color-5)]" />
                    <div className="h-[78%] flex-1 rounded-md bg-[var(--success-color-5)]" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="hero-fade absolute bottom-6 left-1/2 z-20 -translate-x-1/2 text-center text-xs text-[var(--text-color-secondary)]">
          <div className="scroll-cue">向下滚动</div>
        </div>
      </section>

      <section
        id="pin"
        className="pin-section relative h-screen overflow-hidden bg-[var(--bg-color-container)]"
      >
        <div className="absolute left-6 top-1/2 h-48 w-1 -translate-y-1/2 rounded-full bg-[var(--border-color)] md:left-12">
          <div className="pin-fill h-full w-full origin-top rounded-full bg-[var(--brand-color-6)]" />
        </div>
        <div className="relative h-full">
          {LANDING_SCENES.map((scene, index) => (
            <article
              key={scene.index}
              className={`feat feat-${index} absolute inset-0 flex items-center px-16 md:px-28`}
            >
              <div className="max-w-3xl">
                <div className="text-sm text-[var(--brand-color-6)]">{scene.index}</div>
                <h2 className="mt-3 text-4xl font-semibold leading-tight md:text-6xl">
                  {scene.title}
                </h2>
                <p className="mt-5 max-w-xl text-base leading-7 text-[var(--text-color-secondary)]">
                  {scene.body}
                </p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="parallax-band relative overflow-hidden py-28">
        <div className="overflow-hidden">
          <div className="marquee-track whitespace-nowrap px-6 text-[16vw] font-semibold leading-none text-[color-mix(in_srgb,var(--brand-color-6)_16%,transparent)]">
            视差 · 跟随 · 钉住 · 分层 · 视差 · 跟随 · 钉住 · 分层
          </div>
        </div>
        <div className="mt-16 flex flex-col items-stretch gap-4 px-6 md:flex-row md:px-14">
          {LANDING_CARDS.map((card) => (
            <article
              key={card.kicker}
              className={`para-card w-full flex-1 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-color-container)] p-6 ${card.shift}`}
            >
              <div className="text-xs text-[var(--brand-color-6)]">{card.kicker}</div>
              <h3 className="mt-3 text-xl font-semibold">{card.title}</h3>
              <p className="mt-2 text-sm leading-6 text-[var(--text-color-secondary)]">
                {card.body}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section id="reel" className="bg-[var(--bg-color-container)] px-6 py-24 md:px-14">
        <p className="text-xs tracking-[0.18em] text-[var(--brand-color-6)]">TIMELINE</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-3xl font-semibold md:text-4xl">一条时间轴排完</h2>
          <span className="text-sm text-[var(--text-color-secondary)]">
            {reelLabel} · {reelPercent}%
          </span>
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-2">
          <button
            type="button"
            className={`rounded-md px-3 py-1.5 text-xs ${
              reelPlaying
                ? 'bg-[var(--brand-color-6)] text-[var(--text-color-anti)]'
                : 'bg-[var(--bg-color-page)]'
            }`}
            onClick={toggleReel}
          >
            {reelPlaying ? '暂停' : '播放'}
          </button>
          <button
            type="button"
            className="rounded-md bg-[var(--bg-color-page)] px-3 py-1.5 text-xs"
            onClick={reverseReel}
          >
            倒放
          </button>
          <button
            type="button"
            className="rounded-md bg-[var(--bg-color-page)] px-3 py-1.5 text-xs"
            onClick={restartReel}
          >
            重来
          </button>
          {[0.5, 1, 1.5, 2].map((rate) => (
            <button
              key={rate}
              type="button"
              className={`rounded-md px-2.5 py-1.5 text-xs tabular-nums ${
                reelSpeed === rate
                  ? 'bg-[var(--brand-color-6)] text-[var(--text-color-anti)]'
                  : 'bg-[var(--bg-color-page)]'
              }`}
              onClick={() => setReelSpeedRate(rate)}
            >
              {rate}x
            </button>
          ))}
        </div>
        <input
          className="mt-4 w-full"
          type="range"
          min={0}
          max={1}
          step={0.001}
          value={reelProgress}
          aria-label="时间轴进度"
          onChange={scrubReel}
        />
        <div className="mt-3 flex flex-wrap gap-2">
          {REEL_MARKS.map((mark) => (
            <button
              key={mark.id}
              type="button"
              className={`rounded-full px-3 py-1 text-xs ${
                reelLabel === mark.name
                  ? 'bg-[var(--brand-color-6)] text-[var(--text-color-anti)]'
                  : 'bg-[var(--bg-color-page)] text-[var(--text-color-secondary)]'
              }`}
              onClick={() => seekReel(mark.id)}
            >
              {mark.name}
            </button>
          ))}
        </div>
        <div className="mt-8 flex h-36 items-center gap-4 overflow-hidden rounded-2xl border border-[var(--border-color)] bg-[var(--bg-color-page)] px-6">
          <div className="reel-a h-14 w-14 shrink-0 rounded-2xl bg-[var(--brand-color-6)]" />
          <div className="reel-b h-14 w-14 shrink-0 rounded-2xl bg-[var(--warning-color-5)] opacity-0" />
          <div className="reel-c h-14 w-14 shrink-0 rounded-2xl bg-[var(--success-color-5)] opacity-0" />
          <div className="flex gap-2">
            {Array.from({ length: 6 }, (_, index) => (
              <span
                key={index}
                className="reel-dot h-3 w-3 rounded-full bg-[var(--brand-color-6)] opacity-0"
              />
            ))}
          </div>
        </div>
      </section>

      <section id="path" className="px-6 py-24 md:px-14">
        <p className="text-xs tracking-[0.18em] text-[var(--brand-color-6)]">
          DRAWSVG · MOTIONPATH
        </p>
        <h2 className="mt-2 text-3xl font-semibold md:text-4xl">线先画出来，点再沿着走</h2>
        <p className="mt-3 max-w-xl text-sm leading-6 text-[var(--text-color-secondary)]">
          滚到这里，描边补完，四颗珠子错开并一直循环。离开视口会暂停。
        </p>
        <svg className="mt-8 h-56 w-full" viewBox="0 0 800 220" preserveAspectRatio="none">
          <path d={ROUTE_PATH} fill="none" stroke="var(--border-color)" strokeWidth="1.5" />
          <path
            className="route-draw"
            d={ROUTE_PATH}
            fill="none"
            stroke="var(--brand-color-6)"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          {ROUTE_BEADS.map((color, index) => (
            <rect
              key={`bead-${index}`}
              className="route-bead"
              width={16}
              height={8}
              rx={4}
              fill={color}
              opacity={0}
            />
          ))}
        </svg>
      </section>

      <section id="text" className="bg-[var(--bg-color-container)] px-6 py-24 md:px-14">
        <p className="text-xs tracking-[0.18em] text-[var(--brand-color-6)]">
          STAGGER · SCRAMBLETEXT
        </p>
        <h2 className="mt-3 flex flex-wrap text-4xl font-semibold md:text-6xl">
          {[...'核心能力'].map((char, index) => (
            <span key={`c-${index}`} className="inline-block overflow-hidden">
              <span className="letter-in inline-block">{char}</span>
            </span>
          ))}
        </h2>
        <p className="scramble-line mt-8 min-h-10 font-mono text-2xl md:text-3xl">
          {TEXT_PHRASES[0]}
        </p>
        <button
          type="button"
          className="mt-6 rounded-full bg-[var(--brand-color-6)] px-5 py-2.5 text-sm text-[var(--text-color-anti)]"
          onClick={nextPhrase}
        >
          换一句
        </button>
      </section>

      <section id="flip" className="px-6 py-24 md:px-14">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs tracking-[0.18em] text-[var(--brand-color-6)]">FLIP</p>
            <h2 className="mt-2 text-3xl font-semibold md:text-4xl">布局变了，位置补过去</h2>
          </div>
          <button
            type="button"
            className="rounded-full border border-[var(--border-color)] bg-[var(--bg-color-container)] px-5 py-2.5 text-sm"
            onClick={toggleFlip}
          >
            {flipStacked ? '铺回两列' : '叠成一列'}
          </button>
        </div>
        <div
          className={`flip-board relative mt-8 flex flex-wrap gap-3 ${
            flipStacked ? 'flex-col' : 'flex-row'
          }`}
        >
          {flipItems.map((item, index) => (
            <article
              key={item.id}
              data-flip-id={item.id}
              className={`flip-item rounded-2xl border border-[var(--border-color)] bg-[var(--bg-color-container)] p-5 ${
                flipStacked
                  ? index === 0
                    ? 'min-h-40 w-full'
                    : 'min-h-24 w-full'
                  : 'min-h-36 w-full md:w-[calc(50%-0.375rem)]'
              }`}
            >
              <div className="text-xs text-[var(--brand-color-6)]">0{index + 1}</div>
              <h3 className="mt-2 text-xl font-semibold">{item.title}</h3>
              <p className="mt-2 text-sm text-[var(--text-color-secondary)]">{item.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="ease" className="bg-[var(--bg-color-container)] px-6 py-24 md:px-14">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs tracking-[0.18em] text-[var(--brand-color-6)]">EASE</p>
            <h2 className="mt-2 text-3xl font-semibold md:text-4xl">同一段路，四种走法</h2>
          </div>
          <button
            type="button"
            className="rounded-full bg-[var(--brand-color-6)] px-5 py-2.5 text-sm text-[var(--text-color-anti)]"
            onClick={playEases}
          >
            再走一次
          </button>
        </div>
        <div className="mt-8 flex flex-col gap-4">
          {EASE_ROWS.map((row) => (
            <div key={row.ease} className="flex items-center gap-4">
              <span className="w-28 shrink-0 text-xs text-[var(--text-color-secondary)]">
                {row.label}
              </span>
              <div className="ease-lane relative h-8 flex-1 overflow-hidden rounded-full bg-[var(--bg-color-page)]">
                <span
                  className="ease-dot absolute left-1 top-1 h-6 w-6 rounded-full bg-[var(--brand-color-6)]"
                  data-ease={row.ease}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="close-section flex min-h-screen flex-col items-center justify-center px-6 text-center">
        <div className="overflow-hidden">
          <h2 className="close-line text-4xl font-semibold leading-tight md:text-6xl">
            停在你刚看过的地方
          </h2>
        </div>
        <button
          type="button"
          className="magnet mt-8 rounded-full border border-[var(--border-color)] bg-[var(--bg-color-container)] px-6 py-3 text-sm"
          onClick={replay}
        >
          回到顶部
        </button>
      </section>
    </div>
  )
}

export default TpGsapLandingDemo