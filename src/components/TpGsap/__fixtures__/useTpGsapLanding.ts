/**
 * TpGsap `Landing` story 的动画内核：鼠标分层、滚动钉住、时间轴回放、DrawSVG + MotionPath、
 * ScrambleText、Flip 布局切换与缓动对比。
 *
 * 拆出来的原因：整段 gsap.context 的装配、回放控制与 React 状态都在这里，
 * `TpGsapLandingDemo` 只负责页面结构与事件绑定。
 */
import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { gsap } from 'gsap'
import { CustomEase } from 'gsap/CustomEase'
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin'
import { Flip } from 'gsap/Flip'
import { MotionPathPlugin } from 'gsap/MotionPathPlugin'
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import {
  FLIP_SEED,
  LANDING_SCENES,
  REEL_MARKS,
  TEXT_PHRASES,
  findLandingScroller,
} from './gsapLanding'
import type { LandingArgs } from './gsapLanding'

gsap.registerPlugin(
  ScrollTrigger,
  DrawSVGPlugin,
  MotionPathPlugin,
  ScrambleTextPlugin,
  Flip,
  CustomEase,
)

export function useTpGsapLanding(args: LandingArgs) {
  const rootRef = useRef<HTMLDivElement>(null)
  const scrollerRef = useRef<HTMLElement | Window>(window)
  const showreelRef = useRef<gsap.core.Timeline | null>(null)
  const phraseTimelineRef = useRef<gsap.core.Timeline | null>(null)
  const playEasesRef = useRef<() => void>(() => {})

  const [reelPlaying, setReelPlaying] = useState(false)
  const [reelProgress, setReelProgress] = useState(0)
  const [reelLabel, setReelLabel] = useState(REEL_MARKS[0].name)
  const [reelSpeed, setReelSpeed] = useState(1)
  const [flipItems, setFlipItems] = useState(FLIP_SEED.map((item) => ({ ...item })))
  const [flipStacked, setFlipStacked] = useState(false)

  const reelPercent = Math.round(reelProgress * 100)

  function scrollToPin() {
    rootRef.current?.querySelector('#pin')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  function go(id: string) {
    rootRef.current?.querySelector('#' + id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  function replay() {
    const scroller = scrollerRef.current
    if (scroller === window) window.scrollTo({ top: 0, behavior: 'smooth' })
    else (scroller as HTMLElement).scrollTo({ top: 0, behavior: 'smooth' })
  }

  function syncReel(tl: gsap.core.Timeline) {
    setReelProgress(tl.progress())
    let name = REEL_MARKS[0].name
    for (const mark of REEL_MARKS) {
      if (tl.time() + 0.001 >= tl.labels[mark.id]) name = mark.name
    }
    setReelLabel(name)
  }

  function toggleReel() {
    const showreel = showreelRef.current
    if (!showreel) return
    if (showreel.progress() === 1) {
      showreel.restart()
      setReelPlaying(true)
      return
    }
    if (showreel.paused()) {
      showreel.play()
      setReelPlaying(true)
      return
    }
    showreel.pause()
    setReelPlaying(false)
  }

  function reverseReel() {
    const showreel = showreelRef.current
    if (!showreel || showreel.progress() <= 0) return
    showreel.reverse()
    setReelPlaying(true)
  }

  function restartReel() {
    const showreel = showreelRef.current
    if (!showreel) return
    showreel.restart()
    setReelPlaying(true)
  }

  function setReelSpeedRate(rate: number) {
    setReelSpeed(rate)
    showreelRef.current?.timeScale(rate)
  }

  function scrubReel(event: ChangeEvent<HTMLInputElement>) {
    const showreel = showreelRef.current
    if (!showreel) return
    const next = Number(event.target.value)
    showreel.pause()
    showreel.progress(next)
    setReelPlaying(false)
    syncReel(showreel)
  }

  function seekReel(id: string) {
    const showreel = showreelRef.current
    if (!showreel) return
    const at = showreel.labels[id]
    if (at == null) return
    showreel.pause()
    showreel.seek(at)
    setReelPlaying(false)
    syncReel(showreel)
  }

  function nextPhrase() {
    const phraseTimeline = phraseTimelineRef.current
    if (!phraseTimeline) return
    const step = phraseTimeline.duration() / TEXT_PHRASES.length
    const next = (Math.floor(phraseTimeline.time() / step) + 1) % TEXT_PHRASES.length
    phraseTimeline.pause()
    phraseTimeline.time(next * step)
    phraseTimeline.play()
  }

  function toggleFlip() {
    const scope = rootRef.current
    if (!scope) return
    const nodes = scope.querySelectorAll('.flip-item')
    const state = Flip.getState(nodes)
    setFlipStacked((value) => !value)
    setFlipItems((items) => [...items].reverse())
    requestAnimationFrame(() => {
      Flip.from(state, {
        duration: 0.75,
        ease: 'power3.inOut',
        absolute: true,
        stagger: 0.05,
      })
    })
  }

  useEffect(() => {
    const scope = rootRef.current
    if (!scope) return

    const scroller = findLandingScroller(scope)
    scrollerRef.current = scroller
    const strength = Number.isFinite(Number(args.strength)) ? Number(args.strength) : 1
    const scrubInput = Number(args.scrub)
    const scrub: number | boolean = scrubInput > 0 ? scrubInput : true

    const ctx = gsap.context(() => {
      const onScroller = <T extends Record<string, unknown>>(vars: T): T => {
        if (scroller !== window) (vars as Record<string, unknown>).scroller = scroller
        return vars
      }

      gsap.set('.cursor-glow', {
        xPercent: -50,
        yPercent: -50,
        x: window.innerWidth / 2,
        y: window.innerHeight / 2,
      })
      gsap.set('.feat-1, .feat-2', { autoAlpha: 0, y: 48 })
      gsap.set('.pin-fill', { scaleY: 0, transformOrigin: 'top center' })

      const blobX = {
        far: gsap.quickTo('.blob-far', 'x', { duration: 1.15, ease: 'power3.out' }),
        mid: gsap.quickTo('.blob-mid', 'x', { duration: 0.8, ease: 'power3.out' }),
        near: gsap.quickTo('.blob-near', 'x', { duration: 0.45, ease: 'power3.out' }),
      }
      const blobY = {
        far: gsap.quickTo('.blob-far', 'y', { duration: 1.15, ease: 'power3.out' }),
        mid: gsap.quickTo('.blob-mid', 'y', { duration: 0.8, ease: 'power3.out' }),
        near: gsap.quickTo('.blob-near', 'y', { duration: 0.45, ease: 'power3.out' }),
      }
      const copyX = gsap.quickTo('.hero-copy', 'x', { duration: 0.7, ease: 'power3.out' })
      const copyY = gsap.quickTo('.hero-copy', 'y', { duration: 0.7, ease: 'power3.out' })
      const tiltX = gsap.quickTo('.device-tilt', 'x', { duration: 0.6, ease: 'power3.out' })
      const rotX = gsap.quickTo('.device-tilt', 'rotationX', { duration: 0.55, ease: 'power3.out' })
      const rotY = gsap.quickTo('.device-tilt', 'rotationY', { duration: 0.55, ease: 'power3.out' })
      const innerX = gsap.quickTo('.device-inner', 'x', { duration: 0.45, ease: 'power3.out' })
      const innerY = gsap.quickTo('.device-inner', 'y', { duration: 0.45, ease: 'power3.out' })
      const glowX = gsap.quickTo('.cursor-glow', 'x', { duration: 0.45, ease: 'power3.out' })
      const glowY = gsap.quickTo('.cursor-glow', 'y', { duration: 0.45, ease: 'power3.out' })

      const onPointerMove = (event: PointerEvent) => {
        const px = (event.clientX / window.innerWidth - 0.5) * 2
        const py = (event.clientY / window.innerHeight - 0.5) * 2
        blobX.far(px * 16 * strength)
        blobY.far(py * 10 * strength)
        blobX.mid(px * -34 * strength)
        blobY.mid(py * -22 * strength)
        blobX.near(px * 72 * strength)
        blobY.near(py * 48 * strength)
        copyX(px * 12 * strength)
        copyY(py * 8 * strength)
        tiltX(px * 10 * strength)
        rotX(-py * 8 * strength)
        rotY(px * 10 * strength)
        innerX(px * -20 * strength)
        innerY(py * -14 * strength)
        glowX(event.clientX)
        glowY(event.clientY)
      }
      window.addEventListener('pointermove', onPointerMove)

      const magnetCleanups: Array<() => void> = []
      scope.querySelectorAll<HTMLElement>('.magnet').forEach((button) => {
        const onMagnetMove = (event: PointerEvent) => {
          const rect = button.getBoundingClientRect()
          const dx = event.clientX - (rect.left + rect.width / 2)
          const dy = event.clientY - (rect.top + rect.height / 2)
          gsap.to(button, { x: dx * 0.35, y: dy * 0.4, duration: 0.3, ease: 'power3.out' })
        }
        const onMagnetLeave = () => {
          gsap.to(button, { x: 0, y: 0, duration: 0.7, ease: 'elastic.out(1, 0.45)' })
        }
        button.addEventListener('pointermove', onMagnetMove)
        button.addEventListener('pointerleave', onMagnetLeave)
        magnetCleanups.push(() => {
          button.removeEventListener('pointermove', onMagnetMove)
          button.removeEventListener('pointerleave', onMagnetLeave)
        })
      })

      gsap.to('.device-float', {
        y: -12,
        duration: 2.8,
        yoyo: true,
        repeat: -1,
        ease: 'sine.inOut',
      })
      gsap.to('.scroll-cue', {
        y: 8,
        duration: 1.05,
        yoyo: true,
        repeat: -1,
        ease: 'sine.inOut',
      })

      gsap.from('.hero-line', {
        yPercent: 115,
        duration: 1.15,
        stagger: 0.1,
        ease: 'power4.out',
      })
      gsap.from('.hero-fade', {
        autoAlpha: 0,
        y: 18,
        duration: 0.8,
        delay: 0.28,
        stagger: 0.08,
        ease: 'power2.out',
      })

      const hero = () =>
        onScroller({
          trigger: '.hero',
          start: 'top top',
          end: 'bottom top',
          scrub: true,
        })
      gsap.to('.blob-far-scroll', { yPercent: 16, ease: 'none', scrollTrigger: hero() })
      gsap.to('.blob-mid-scroll', { yPercent: 28, ease: 'none', scrollTrigger: hero() })
      gsap.to('.blob-near-scroll', { yPercent: -24, ease: 'none', scrollTrigger: hero() })
      gsap.to('.hero-copy-scroll', { yPercent: 22, ease: 'none', scrollTrigger: hero() })
      gsap.to('.device-wrap', { yPercent: -14, ease: 'none', scrollTrigger: hero() })

      const pin = gsap.timeline({
        scrollTrigger: onScroller({
          trigger: '.pin-section',
          start: 'top top',
          end: '+=220%',
          pin: true,
          scrub,
          anticipatePin: 1,
        }),
      })
      LANDING_SCENES.forEach((_, index) => {
        if (index === 0) {
          pin.to({}, { duration: 0.55 })
          return
        }
        pin.to(`.feat-${index - 1}`, { autoAlpha: 0, y: -40, duration: 0.4 })
        pin.fromTo(
          `.feat-${index}`,
          { autoAlpha: 0, y: 48 },
          { autoAlpha: 1, y: 0, duration: 0.45, immediateRender: false },
          '<0.06',
        )
        pin.to({}, { duration: 0.5 })
      })
      pin.fromTo(
        '.pin-fill',
        { scaleY: 0 },
        { scaleY: 1, ease: 'none', duration: pin.duration() },
        0,
      )

      gsap.to('.marquee-track', {
        xPercent: -22,
        ease: 'none',
        scrollTrigger: onScroller({
          trigger: '.parallax-band',
          start: 'top bottom',
          end: 'bottom top',
          scrub: true,
        }),
      })

      const cardShift = [-48, 84, -18]
      scope.querySelectorAll<HTMLElement>('.para-card').forEach((card, index) => {
        gsap.to(card, {
          y: (cardShift[index] ?? 0) * strength,
          ease: 'none',
          scrollTrigger: onScroller({
            trigger: '.parallax-band',
            start: 'top bottom',
            end: 'bottom top',
            scrub: true,
          }),
        })
      })

      gsap.from('.close-line', {
        yPercent: 120,
        ease: 'none',
        scrollTrigger: onScroller({
          trigger: '.close-section',
          start: 'top 80%',
          end: 'top 40%',
          scrub: true,
        }),
      })

      CustomEase.create('lumen-ease', 'M0,0 C0.18,0.86 0.22,1.12 1,1')

      gsap.set('.reel-b', { x: -90, autoAlpha: 0 })
      gsap.set('.reel-c', { scale: 0.35, autoAlpha: 0 })
      gsap.set('.reel-dot', { y: 22, autoAlpha: 0 })
      const playback: { tl?: gsap.core.Timeline } = {}
      const reel = gsap.timeline({
        paused: true,
        defaults: { duration: 0.65, ease: 'power3.out' },
        onUpdate() {
          if (playback.tl) syncReel(playback.tl)
        },
        onComplete() {
          setReelPlaying(false)
        },
        onReverseComplete() {
          setReelPlaying(false)
        },
      })
      playback.tl = reel
      showreelRef.current = reel
      reel.addLabel('to', 0)
      reel.to('.reel-a', { x: 120, rotation: 16 }, 'to')
      reel.addLabel('fromTo', '>')
      reel.fromTo(
        '.reel-b',
        { x: -90, autoAlpha: 0 },
        { x: 0, autoAlpha: 1, immediateRender: false },
        'fromTo',
      )
      reel.fromTo(
        '.reel-c',
        { scale: 0.35, autoAlpha: 0 },
        { scale: 1, autoAlpha: 1, immediateRender: false },
        '<0.12',
      )
      reel.addLabel('stagger', '>')
      reel.to(
        '.reel-dot',
        {
          y: 0,
          autoAlpha: 1,
          stagger: { each: 0.07, from: 'center' },
          ease: 'back.out(1.7)',
        },
        'stagger',
      )
      reel.addLabel('settle', '>')
      reel.to(
        '.reel-a',
        { x: 28, rotation: 0, duration: 0.85, ease: 'elastic.out(1,0.55)' },
        'settle',
      )
      ScrollTrigger.create(
        onScroller({
          trigger: '#reel',
          start: 'top 70%',
          once: true,
          onEnter() {
            reel.play()
            setReelPlaying(true)
          },
        }),
      )

      const route = scope.querySelector('.route-draw')
      if (route instanceof SVGPathElement) {
        gsap.set(route, { drawSVG: 0 })
        gsap.to(route, {
          drawSVG: '100%',
          duration: 1.5,
          ease: 'power2.inOut',
          scrollTrigger: onScroller({
            trigger: '#path',
            start: 'top 75%',
            toggleActions: 'play none none reverse',
          }),
        })
        gsap.to('.route-bead', {
          opacity: 1,
          duration: 0.35,
          stagger: 0.12,
          scrollTrigger: onScroller({
            trigger: '#path',
            start: 'top 75%',
            toggleActions: 'play none none reverse',
          }),
        })
        gsap.to('.route-bead', {
          motionPath: {
            path: route,
            align: route,
            alignOrigin: [0.5, 0.5],
            autoRotate: true,
          },
          duration: 5.5,
          ease: 'none',
          repeat: -1,
          stagger: 0.4,
          immediateRender: false,
          scrollTrigger: onScroller({
            trigger: '#path',
            start: 'top 78%',
            toggleActions: 'play pause resume pause',
          }),
        })
      }

      gsap.from('.letter-in', {
        yPercent: 120,
        duration: 0.7,
        stagger: 0.05,
        ease: 'power4.out',
        scrollTrigger: onScroller({
          trigger: '#text',
          start: 'top 75%',
          toggleActions: 'play none none reverse',
        }),
      })
      const phrases = gsap.timeline({ repeat: -1 })
      phraseTimelineRef.current = phrases
      TEXT_PHRASES.forEach((text) => {
        phrases.to('.scramble-line', {
          duration: 0.95,
          ease: 'none',
          scrambleText: { text, chars: '01ABCDEF', speed: 0.4, revealDelay: 0.2 },
        })
        phrases.to({}, { duration: 1 })
      })

      playEasesRef.current = () => {
        scope.querySelectorAll<HTMLElement>('.ease-lane').forEach((lane) => {
          const dot = lane.querySelector<HTMLElement>('.ease-dot')
          if (!dot) return
          const distance = Math.max(0, lane.clientWidth - dot.offsetWidth - 4)
          gsap.fromTo(
            dot,
            { x: 0 },
            {
              x: distance,
              duration: 1.25,
              ease: dot.dataset.ease || 'power1.out',
              overwrite: 'auto',
            },
          )
        })
      }
      ScrollTrigger.create(
        onScroller({
          trigger: '#ease',
          start: 'top 70%',
          once: true,
          onEnter: playEasesRef.current,
        }),
      )

      ScrollTrigger.refresh()

      return () => {
        window.removeEventListener('pointermove', onPointerMove)
        magnetCleanups.forEach((cleanup) => cleanup())
      }
    }, scope)

    return () => {
      ctx.revert()
      showreelRef.current = null
      phraseTimelineRef.current = null
    }
  }, [args.strength, args.scrub])

  return {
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
    playEases: () => playEasesRef.current(),
  }
}