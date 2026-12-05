import { useEffect, useRef } from 'react'
import type { Meta, StoryObj } from '@storybook/react'
import { gsap } from 'gsap'
import { TpGsap } from './TpGsap'
import type { LandingArgs } from './__fixtures__/gsapLanding'
import { TpGsapLandingDemo } from './__fixtures__/TpGsapLandingDemo'

const meta: Meta<typeof TpGsap> = {
  title: '2. Third Party/3D & Graphics/TpGsap',
  component: TpGsap,
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          '一条官网长页把 GSAP 核心过一遍：补间、时间轴、滚动视差、路径、文字、布局翻转和缓动。',
      },
    },
  },
  tags: ['autodocs'],
}

export default meta
type Story = StoryObj<typeof meta>

interface FromToArgs {
  selector: gsap.TweenTarget
  rotation: number
  x: number
  duration: number
}

function FromToDemo({ args }: { args: FromToArgs }) {
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const ctx = gsap.context(() => {
      // gsap.to
      gsap.to('.box.to', {
        rotation: args.rotation,
        x: args.x,
        duration: args.duration,
      })
      // gsap.from
      gsap.from('.box.from', {
        rotation: args.rotation,
        x: args.x,
        duration: args.duration,
      })
      // gsap.fromTo
      gsap.fromTo(
        '.box.fromto',
        { opacity: 0, x: 0 },
        {
          opacity: 1,
          rotation: args.rotation,
          x: args.x,
          duration: args.duration,
        },
      )
    }, rootRef)

    return () => ctx.revert()
  }, [args.rotation, args.x, args.duration])

  return (
    <div ref={rootRef} className="space-y-4">
      <div>
        <div className="box to w-12 h-12 rounded bg-[var(--button-brand-tint-hover-bg)]0" />
      </div>
      <div>
        <div className="box from w-12 h-12 rounded bg-[var(--success-color-6)]" />
      </div>
      <div>
        <div className="box fromto w-12 h-12 rounded bg-[var(--error-color-6)]" />
      </div>
    </div>
  )
}

export const FromTo: StoryObj<FromToArgs> = {
  args: {
    selector: '.box',
    rotation: 27,
    x: 100,
    duration: 8,
  },
  argTypes: {
    duration: {
      control: { type: 'number', min: 0, step: 0.1 },
      description: '动画时长（秒）',
    },
    rotation: {
      control: { type: 'number', step: 1 },
      description: '旋转角度（deg）',
    },
    x: {
      control: { type: 'number', step: 1 },
      description: '水平位移（px）',
    },
  },
  render: (args) => <FromToDemo args={args} />,
}

interface TimelineArgs {
  duration: number
  ease: string
  paused: boolean
}

function TimelineDemo({ args }: { args: TimelineArgs }) {
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        defaults: { duration: args.duration, ease: args.ease },
        paused: args.paused,
      })
      tl.to('.box-tl.one', { x: 80, rotation: 25 })
        .from('.box-tl.two', { x: -60, opacity: 0 })
        .fromTo(
          '.box-tl.three',
          { scale: 0.6, opacity: 0.7 },
          { scale: 1, opacity: 1, x: 60 },
        )

      if (!args.paused) tl.play()
    }, rootRef)

    return () => ctx.revert()
  }, [args.duration, args.ease, args.paused])

  return (
    <div ref={rootRef} className="space-y-4">
      <div>
        <div className="box-tl one w-12 h-12 rounded bg-violet-500" />
      </div>
      <div>
        <div className="box-tl two w-12 h-12 rounded bg-amber-500" />
      </div>
      <div>
        <div className="box-tl three w-12 h-12 rounded bg-emerald-500" />
      </div>
    </div>
  )
}

export const Timeline: StoryObj<TimelineArgs> = {
  args: {
    duration: 0.8,
    ease: 'power2.out',
    paused: false,
  },
  render: (args) => <TimelineDemo args={args} />,
}

export const Landing: StoryObj<LandingArgs> = {
  name: '核心能力',
  args: {
    strength: 1,
    scrub: 0.7,
  },
  argTypes: {
    strength: {
      control: { type: 'number', min: 0.2, max: 2, step: 0.1 },
      description: '鼠标与滚动视差的幅度',
    },
    scrub: {
      control: { type: 'number', min: 0, max: 2, step: 0.1 },
      description: '滚动钉住段的平滑时间（秒），0 为即时跟随',
    },
  },
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        story:
          '同一页演示 GSAP 核心：鼠标 quickTo 与吸附、ScrollTrigger 钉住和视差、可倒放的时间轴（to / fromTo / stagger）、DrawSVG + MotionPath、ScrambleText、Flip 换布局，以及四种缓动对比。',
      },
    },
  },
  render: (args) => <TpGsapLandingDemo args={args} />,
}