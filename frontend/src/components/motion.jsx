import { useEffect, useState } from 'react'
import { useReveal, useScrollProgress } from '../hooks'

// 全屏飘落的花瓣
const PETALS = Array.from({ length: 22 }).map((_, i) => ({
  left: `${(i * 4.6) % 100}%`,
  drift: `${(i % 2 ? 1 : -1) * (24 + (i % 5) * 26)}px`,
  spin: `${(i % 2 ? 1 : -1) * (220 + (i % 4) * 150)}deg`,
  size: `${9 + (i % 5) * 4}px`,
  duration: `${8 + (i % 6) * 1.7}s`,
  delay: `${-(i % 8) * 1.4}s`
}))

export function Petals() {
  return (
    <div className="petals" aria-hidden="true">
      {PETALS.map((p, i) => (
        <span
          key={i}
          className="petal"
          style={{
            left: p.left,
            width: p.size,
            height: p.size,
            animationDuration: p.duration,
            animationDelay: p.delay,
            '--drift': p.drift,
            '--spin': p.spin
          }}
        />
      ))}
    </div>
  )
}

// 顶部阅读 / 滚动进度条
export function ScrollProgress() {
  const progress = useScrollProgress()
  return (
    <div className="scroll-progress" style={{ transform: `scaleX(${progress})` }} aria-hidden="true" />
  )
}

// 通用滚动揭示容器
export function Reveal({ children, delay = 0, className = '', as: Tag = 'div' }) {
  const [ref, visible] = useReveal()
  return (
    <Tag
      ref={ref}
      className={`reveal${visible ? ' is-visible' : ''}${className ? ' ' + className : ''}`}
      style={delay ? { transitionDelay: `${delay}ms` } : undefined}
    >
      {children}
    </Tag>
  )
}

// 回到顶部
export function BackToTop() {
  const [show, setShow] = useState(false)
  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > 600)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  return (
    <button
      className={`to-top${show ? ' show' : ''}`}
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      aria-label="回到顶部"
    >
      ↑
    </button>
  )
}
