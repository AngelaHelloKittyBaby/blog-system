import { useEffect, useState } from 'react'
import { useProfile, useRotating, useScrollY, resolveDisplayProfile } from '../hooks'
import { heroCover, nav, sentences } from '../data'
import { Reveal } from './motion'
import { useAuth } from './auth'

// 无缝拼接的波浪路径（首尾切线水平，波形不对称以保证平移动画可见）
const WAVE_D =
  'M0,22 C120,22 220,84 400,84 C580,84 620,18 800,18 C980,18 1040,84 1240,84 C1330,84 1370,22 1440,22 L1440,90 L0,90 Z'
const WAVE_D_BACK =
  'M0,40 C160,40 200,70 360,70 C520,70 560,30 720,30 C880,30 940,70 1120,70 C1280,70 1320,40 1440,40 L1440,90 L0,90 Z'

// 顶部导航
export function Header({ query, onQuery, onSearch, route }) {
  const [profile] = useProfile()
  const { user, isAdmin, logout } = useAuth() // 登录态：未登录显示「登录」，已登录显示昵称 + 退出；admin 额外显示「管理」入口
  // 顶栏 logo 头像：登录用户优先，和右侧昵称、侧边栏、首页 Hero 保持同一个人，
  // 避免换用户登录后左边还是站长头像、右边已是新用户的不一致。
  const me = resolveDisplayProfile(user, profile)
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false) // 右上角头像下拉菜单开关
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
          {/* logo 信息跟随当前登录用户：已登录显示该用户头像 + 「{昵称} 的博客」；
              未登录没有用户信息，只显示不带人名的中性「博客」二字，避免出现「Angela 的博客」。 */}
          {user && <img className="logo-mark" src={me.avatar} alt={me.name} />}
          <span className="logo-text">
            {user ? `${me.name} 的博客` : '博客'}
            <small>记录 · 思考 · 分享</small>
          </span>
        </a>
        <nav className="nav">
          {nav
            // 关于页是登录用户的个人资料页，未登录隐藏入口；路由守卫另兜底防直接输 URL
            .filter(([, key]) => user || key !== 'about')
            .map(([label, key, icon]) => (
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
            <input
              placeholder="搜索文章..."
              value={query}
              onChange={(e) => onQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  onSearch && onSearch()
                }
              }}
            />
          </label>
          <div className="header-auth">
            {user ? (
              // 已登录：右上角只放一个头像，点开是下拉菜单（资料 / 我的收藏 / 管理 / 退出）。
              // 原来一整排胶囊按钮挤在一起很杂乱，收进下拉后顶栏只剩一个元素，干净很多。
              <div className="user-menu">
                <button
                  className="user-menu-toggle"
                  onClick={() => setMenuOpen((v) => !v)}
                  type="button"
                  aria-label="用户菜单"
                  aria-expanded={menuOpen}
                >
                  <img src={me.avatar} alt={me.name} />
                </button>
                {menuOpen && (
                  <>
                    {/* 透明遮罩铺满视口：点菜单外任意处关闭（移动端也适用） */}
                    <div className="user-menu-backdrop" onClick={() => setMenuOpen(false)} />
                    <div className="user-menu-dropdown" role="menu">
                      <div className="user-menu-head">
                        <img src={me.avatar} alt="" />
                        <div className="user-menu-name">
                          <strong>{user.nickname || user.username}</strong>
                          <span>@{user.username}</span>
                        </div>
                      </div>
                      <a className="user-menu-item" href="#/profile" onClick={() => setMenuOpen(false)}>
                        资料
                      </a>
                      <a className="user-menu-item" href="#/favorites" onClick={() => setMenuOpen(false)}>
                        我的收藏
                      </a>
                      {isAdmin && (
                        <a className="user-menu-item" href="#/manage" onClick={() => setMenuOpen(false)}>
                          管理
                        </a>
                      )}
                      <button
                        className="user-menu-item danger"
                        onClick={() => {
                          setMenuOpen(false)
                          logout()
                        }}
                        type="button"
                      >
                        退出
                      </button>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <a className="btn ghost header-login" href="#/login">
                登录
              </a>
            )}
          </div>
        </div>
      </div>
    </header>
  )
}

// 首屏 Banner：满屏视频背景，滚动 / 点击后收成半屏，底部为动态波浪（参考 POETIZE 首页形式）
const bannerVideo = '/blossom-tree-through-a-roof.mp4'

export function Banner() {
  const { user } = useAuth() // 未登录时隐藏「关于我」按钮（关于页是个人资料页，需登录）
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
              <a className="btn primary" href="#/archive">
                浏览文章
              </a>
              {user && (
                <a className="btn ghost" href="#/about">
                  关于我
                </a>
              )}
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
  const { user } = useAuth()
  const brandName = user ? `${user.nickname || user.username} 的博客` : '个人博客'
  const avatar = user?.avatar && user.avatar !== '/default-avatar.png' ? user.avatar : '/default-avatar.svg'
  return (
    <footer className="footer">
      <div className="footer-inner">
        <div className="footer-brand">
          {user ? (
            <img className="logo-mark footer-avatar" src={avatar} alt="" onError={(e) => { e.currentTarget.src = '/default-avatar.svg' }} />
          ) : (
            <span className="logo-mark">✦</span>
          )}
          <div>
            <strong>{brandName}</strong>
            <p>用文字记录每一次技术成长的瞬间</p>
          </div>
        </div>
        <div className="footer-links">
          <a href="#/">首页</a>
          <a href="#/archive">文章归档</a>
          {user && <a href="#/about">关于我</a>}
          <a href="#/archive">全部文章</a>
        </div>
        <p className="copyright">© 2026 {brandName} · 用代码记录成长 · Powered by React</p>
      </div>
    </footer>
  )
}
