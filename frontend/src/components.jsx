import { useEffect, useState } from 'react'
import { useCountUp, useReveal, useRotating, useScrollProgress, useScrollY } from './hooks'
import {
  archives,
  articles as allArticles,
  currentUser,
  heroCover,
  messages,
  nav,
  playlist,
  profile,
  sentences,
  siteStats,
  tagCloud
} from './data'

// 播放时冒出的跳动音符：数量与访客留言一一对应，从右下角播放器扩散到整个屏幕
const NOTE_CHARS = ['🎵', '♪', '♫', '🎶', '♩', '♬', '❀', '✿']
const NOTE_COLORS = ['#ff9ec4', '#ffb8d0', '#ffc2d4', '#ff8fbc', '#ffb0c9', '#ffd6e4', '#ff8fab', '#ffc8d9']
const NOTES = messages.map((_, i) => {
  const t = i / Math.max(1, messages.length - 1)
  return {
    char: NOTE_CHARS[i % NOTE_CHARS.length],
    color: NOTE_COLORS[i % NOTE_COLORS.length],
    x: `${-(12 + t * 76)}vw`,
    y: `${-(42 + (i % 3) * 17)}vh`,
    rot: `${(i % 2 ? 1 : -1) * (16 + (i % 3) * 12)}deg`,
    delay: `${(i % 6) * 0.7}s`,
    duration: `${11 + (i % 4) * 1.6}s`,
    size: `${30 + (i % 3) * 12}px`
  }
})
// 无缝拼接的波浪路径（首尾切线水平，波形不对称以保证平移动画可见）
const WAVE_D =
  'M0,22 C120,22 220,84 400,84 C580,84 620,18 800,18 C980,18 1040,84 1240,84 C1330,84 1370,22 1440,22 L1440,90 L0,90 Z'
const WAVE_D_BACK =
  'M0,40 C160,40 200,70 360,70 C520,70 560,30 720,30 C880,30 940,70 1120,70 C1280,70 1320,40 1440,40 L1440,90 L0,90 Z'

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

// 顶部导航
export function Header({ theme, onToggleTheme, query, onQuery, route }) {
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
          <button className="icon-btn" onClick={onToggleTheme} aria-label="切换主题">
            {theme === 'dark' ? '☀' : '☾'}
          </button>
          <img className="avatar" src={currentUser.avatar} alt={currentUser.name} title={currentUser.name} />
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

// 封面图文章卡片
export function ArticleCard({ article, index = 0, onOpen }) {
  return (
    <Reveal className="article-card" delay={(index % 4) * 70}>
      <article className={article.pinned ? 'article pinned' : 'article'} onClick={() => onOpen(article)}>
        <div className="article-cover">
          <img src={article.cover} alt={article.title} loading="lazy" />
          {article.pinned && <span className="pin">置顶</span>}
        </div>
        <div className="article-body">
          <div className="article-meta">
            <span className="tag">{article.category}</span>
            <span>{article.date}</span>
            <span>{article.reading} 分钟读完</span>
          </div>
          <h3>{article.title}</h3>
          <p>{article.summary}</p>
          <div className="article-bottom">
            <div className="tags">
              {article.tags.map((t) => (
                <span key={t}>#{t}</span>
              ))}
            </div>
            <div className="metrics">
              <span>◷ {article.views.toLocaleString()}</span>
              <span>♡ {article.likes}</span>
            </div>
          </div>
        </div>
      </article>
    </Reveal>
  )
}

// 站点统计数字项
function StatItem({ label, value }) {
  const [ref, visible] = useReveal({ threshold: 0.4 })
  const n = useCountUp(value, visible)
  return (
    <div ref={ref} className="stat-item">
      <strong>{Math.round(n).toLocaleString()}</strong>
      <span>{label}</span>
    </div>
  )
}

// 右侧信息栏
export function Sidebar({ onOpen }) {
  const latest = allArticles.slice(0, 5)
  const maxTag = Math.max(...tagCloud.map(([, n]) => n))
  return (
    <aside className="sidebar">
      <Reveal className="widget profile-widget">
        <span className="profile-cover" aria-hidden="true" />
        <img className="avatar-lg" src={profile.avatar} alt={profile.name} />
        <h3>{profile.name}</h3>
        <p className="widget-text">{profile.bio}</p>
        <div className="socials">
          {profile.socials.map(([name, icon]) => (
            <span key={name} title={name}>
              {icon}
            </span>
          ))}
        </div>
        <div className="profile-stats">
          <div>
            <span>📖 文章</span>
            <strong>{profile.stats.articles}</strong>
          </div>
          <div>
            <span>💗 点赞</span>
            <strong>{profile.stats.likes}</strong>
          </div>
          <div>
            <span>🔥 访问量</span>
            <strong>{(profile.stats.views / 1000).toFixed(1)}k</strong>
          </div>
        </div>
      </Reveal>

      <Reveal className="widget">
        <p className="widget-title">站点统计</p>
        <div className="stat-grid">
          {siteStats.map(([label, value]) => (
            <StatItem label={label} value={value} key={label} />
          ))}
        </div>
      </Reveal>

      <Reveal className="widget">
        <p className="widget-title">标签云</p>
        <div className="tag-cloud">
          {tagCloud.map(([name, count]) => (
            <span key={name} style={{ fontSize: `${12 + (count / maxTag) * 8}px` }}>
              {name}
            </span>
          ))}
        </div>
      </Reveal>

      <Reveal className="widget">
        <p className="widget-title">最新文章</p>
        <ul className="latest-list">
          {latest.map((a) => (
            <li key={a.id} onClick={() => onOpen(a)}>
              <img src={a.cover} alt="" loading="lazy" />
              <div>
                <span className="latest-title">{a.title}</span>
                <small>{a.date}</small>
              </div>
            </li>
          ))}
        </ul>
      </Reveal>

      <Reveal className="widget">
        <p className="widget-title">文章归档</p>
        <ul className="archive-list">
          {archives.map(([label, count]) => (
            <li key={label}>
              <span>{label}</span>
              <i>{count} 篇</i>
            </li>
          ))}
        </ul>
      </Reveal>
    </aside>
  )
}

// 悬浮音乐播放器（右下角 CD，音符飘满全屏且与留言一一对应）
export function MusicPlayer() {
  const [playing, setPlaying] = useState(false)
  const [index, setIndex] = useState(0)
  const [hoverNote, setHoverNote] = useState(-1)
  const track = playlist[index]
  const cover = track.cover || heroCover
  const step = (d) => setIndex((i) => (i + d + playlist.length) % playlist.length)

  return (
    <>
      {playing && (
        <div className="notes">
          {NOTES.map((n, i) => (
            <span
              key={i}
              className="note"
              style={{
                '--x': n.x,
                '--y': n.y,
                '--rot': n.rot,
                '--color': n.color,
                '--delay': n.delay,
                '--dur': n.duration,
                '--size': n.size
              }}
              onMouseEnter={() => setHoverNote(i)}
              onMouseLeave={() => setHoverNote((v) => (v === i ? -1 : v))}
            >
              <span className="note-glyph" aria-hidden="true">
                {n.char}
              </span>
              {hoverNote === i && (
                <span className="note-tip">
                  <b>{messages[i][0]}</b>
                  <i>{messages[i][1]}</i>
                </span>
              )}
            </span>
          ))}
        </div>
      )}

      <div className="music-dock">
        <div className={`record${playing ? ' playing' : ''}`} onClick={() => setPlaying((v) => !v)}>
          <img src={cover} alt="" />
          <span className="record-hole" />
        </div>
        <div className="music-info">
          <strong>{track.title}</strong>
          <small>{track.artist}</small>
        </div>
        <div className="music-controls">
          <button onClick={() => step(-1)} aria-label="上一首">
            ⏮
          </button>
          <button className="music-play" onClick={() => setPlaying((v) => !v)} aria-label="播放 / 暂停">
            {playing ? '❚❚' : '▶'}
          </button>
          <button onClick={() => step(1)} aria-label="下一首">
            ⏭
          </button>
        </div>
      </div>
    </>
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
