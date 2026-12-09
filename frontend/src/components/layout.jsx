import { useEffect, useState } from 'react'
import { useProfile, useRotating, useScrollY } from '../hooks'
import { heroCover, nav, sentences } from '../data'
import { Reveal } from './motion'

// 无缝拼接的波浪路径（首尾切线水平，波形不对称以保证平移动画可见）
const WAVE_D =
  'M0,22 C120,22 220,84 400,84 C580,84 620,18 800,18 C980,18 1040,84 1240,84 C1330,84 1370,22 1440,22 L1440,90 L0,90 Z'
const WAVE_D_BACK =
  'M0,40 C160,40 200,70 360,70 C520,70 560,30 720,30 C880,30 940,70 1120,70 C1280,70 1320,40 1440,40 L1440,90 L0,90 Z'

// 顶部导航
export function Header({ query, onQuery, route }) {
  const [profile] = useProfile()
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // 首页首屏：导航浮在视频之上（透明 + 浅色文字 + 悬浮暗色遮罩）
  const overHero = route.name === 'home' && !scrolled

  return (
    <header className={`header${scrolled ? ' scrolled' : ''}${overHero ? ' over-hero' : ''}`}>
      <div className="header-inner">
        <a className="logo" href="#/">
          <img className="logo-mark" src={profile.avatar} alt={profile.name} />
          <span className="logo-text">
            Angela 的博客
            <small>记录 · 思考 · 分享</small>
          </span>
        </a>
        <nav className="nav">
          {nav.map(([label, key, icon]) => (
            <a
              key={key}
              href={key === 'home' ? '#/' : `#/${key}`}
              className={route.name === key ? 'active' : ''}
            >
              <span className="nav-emoji" aria-hidden="true">
                {icon}
              </span>
              {label}
            </a>
          ))}
        </nav>
        <div className="header-actions">
          <label className="search">
            <span>⌕</span>
            <input placeholder="搜索文章..." value={query} onChange={(e) => onQuery(e.target.value)} />
          </label>
        </div>
      </div>
    </header>
  )
}

// 首屏 Banner：满屏视频背景，滚动 / 点击后收成半屏，底部为动态波浪（参考 POETIZE 首页形式）
const bannerVideo = '/blossom-tree-through-a-roof.mp4'

export function Banner() {
  const sentence = useRotating(sentences, 4200)
  const scrollY = useScrollY()
  // 展开满屏 / 收起半屏（点击下箭头触发，用 CSS 过渡平滑过渡）
  const [collapsed, setCollapsed] = useState(false)
  useEffect(() => {
    if (scrollY < 12) setCollapsed(false)
  }, [scrollY])

  // 导航栏 fixed 不占位，首屏直接铺满整屏；收起后为半屏
  const height = collapsed ? '54vh' : '100vh'

  const scrollNext = () => setCollapsed(true)

  return (
    <section className="banner" id="top">
      <div className="banner-inner" style={{ height, minHeight: height }}>
        <video
          className="banner-bg"
          src={bannerVideo}
          poster={heroCover}
          autoPlay
          muted
          loop
          playsInline
          aria-hidden="true"
        />
        <div className="banner-veil" aria-hidden="true" />
        <div className="banner-content">
          <Reveal>
            <p className="banner-kicker">记录 · 思考 · 分享</p>
          </Reveal>
          <Reveal delay={90}>
            <h1 className="banner-title">
              欢迎来到我的<span className="grad">博客</span>
            </h1>
          </Reveal>
          <Reveal delay={170}>
            <p className="banner-sentence" key={sentence}>
              {sentence}
            </p>
          </Reveal>
          <Reveal delay={250}>
            <div className="banner-actions">
              <a className="btn primary" href="#/articles">
                浏览文章
              </a>
              <a className="btn ghost" href="#/about">
                关于我
              </a>
            </div>
          </Reveal>
        </div>

        <button
          className={`banner-scroll${collapsed ? ' hidden' : ''}`}
          onClick={scrollNext}
          aria-label="向下滚动"
        >
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </button>

        <div className="banner-wave back" aria-hidden="true">
          {[0, 1].map((k) => (
            <svg key={k} viewBox="0 0 1440 90" preserveAspectRatio="none">
              <path d={WAVE_D_BACK} />
            </svg>
          ))}
        </div>
        <div className="banner-wave" aria-hidden="true">
          {[0, 1].map((k) => (
            <svg key={k} viewBox="0 0 1440 90" preserveAspectRatio="none">
              <path d={WAVE_D} />
            </svg>
          ))}
        </div>
      </div>
    </section>
  )
}

// 内页头部（独立页面通用标题）
export function PageHead({ kicker, title, desc }) {
  return (
    <Reveal className="page-head">
      {kicker && <p className="page-kicker">{kicker}</p>}
      <h1>{title}</h1>
      {desc && <p className="page-desc">{desc}</p>}
    </Reveal>
  )
}

// 主区小节标题
export function SectionTitle({ no, title, desc }) {
  return (
    <Reveal className="section-title">
      {no && <span className="section-no">{no}</span>}
      <div className="section-title-body">
        <h2>{title}</h2>
        {desc && <p>{desc}</p>}
      </div>
    </Reveal>
  )
}

// 页脚
export function Footer() {
  return (
    <footer className="footer">
      <div className="footer-inner">
        <div className="footer-brand">
          <span className="logo-mark">A</span>
          <div>
            <strong>Angela 的博客</strong>
            <p>用文字记录每一次技术成长的瞬间</p>
          </div>
        </div>
        <div className="footer-links">
          <a href="#/">首页</a>
          <a href="#/archive">文章归档</a>
          <a href="#/about">关于我</a>
          <a href="#/articles">全部文章</a>
        </div>
        <p className="copyright">© 2026 Angela 的博客 · 用代码记录成长 · Powered by React</p>
      </div>
    </footer>
  )
}
