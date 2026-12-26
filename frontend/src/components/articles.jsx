import { useState, useEffect } from 'react'
import { useCountUp, useProfile, useReveal, go, resolveDisplayProfile } from '../hooks'
import { Reveal } from './motion'
import { useAuth } from './auth'
import { useAsync } from '../api/hooks'
import { api } from '../api'
import { updateArticleLike, updateArticleSave, loadAllArticles, loadArchives, loadSiteStats, loadTagCloud } from '../api/store'

// 卡片里点赞按钮的样式：去掉默认按钮外观，和原来的 ♡ 文字融为一体
const cardLikeStyle = {
  border: 'none',
  background: 'none',
  cursor: 'pointer',
  padding: 0,
  font: 'inherit',
  color: 'inherit'
}

// LikeButton 点赞按钮：卡片 / 详情通用。
// 内部管理「是否点赞 + 计数」本地状态，点击调后端 toggle，
// 成功后同步本地状态 + 更新 store 缓存（让其他页面显示一致）。
// 未登录点击 → 跳登录（记下当前页，登录后能跳回来）。
// onChange 可选：详情页用它把点赞结果回写到 article 状态，保持 hero 计数同步。
export function LikeButton({ id, liked, count, className = '', label, style, onChange }) {
  const { user } = useAuth()
  const [busy, setBusy] = useState(false)
  const [cur, setCur] = useState({ liked: !!liked, count: count || 0 })
  // 外部 props 变了（比如重新加载文章）时同步本地状态
  useEffect(() => {
    setCur({ liked: !!liked, count: count || 0 })
  }, [liked, count])

  const onClick = async (e) => {
    e.stopPropagation() // 卡片整体可点击，阻止冒泡避免误触发打开文章
    if (!user) {
      sessionStorage.setItem('blog.redirect', window.location.hash.slice(1) || '/')
      go('/login')
      return
    }
    if (busy) return
    setBusy(true)
    try {
      const res = await api.toggleLike(id)
      setCur({ liked: res.liked, count: res.count })
      updateArticleLike(id, res.liked, res.count)
      onChange?.(res.liked, res.count)
    } catch {
      /* 失败静默，状态保持不变 */
    } finally {
      setBusy(false)
    }
  }

  return (
    <button
      type="button"
      className={`${className}${cur.liked ? ' on' : ''}`}
      onClick={onClick}
      disabled={busy}
      style={style}
      aria-label="点赞"
    >
      <span style={{ color: cur.liked ? '#e74c3c' : 'inherit' }}>{cur.liked ? '💗' : '♡'}</span>
      {label ? (
        <>
          <b>{cur.count}</b>
          <i>{label}</i>
        </>
      ) : (
        <b>{cur.count}</b>
      )}
    </button>
  )
}

// SaveButton 收藏按钮：详情 / 收藏页通用。镜像 LikeButton 的交互模式：
// 未登录跳登录（记下当前页，登录后跳回），登录后调后端 toggle，
// 成功后同步本地状态 + 更新 store 缓存（让列表页 savedByMe 也一致）。
// 收藏没有计数，只有「已收藏 / 收藏」两态；onChange 可选，详情页用来回写 article 状态。
export function SaveButton({ id, saved, className = '', label, sublabel, style, onChange }) {
  const { user } = useAuth()
  const [busy, setBusy] = useState(false)
  const [cur, setCur] = useState({ saved: !!saved })
  // 外部 props 变化（重新加载文章）时同步本地状态
  useEffect(() => {
    setCur({ saved: !!saved })
  }, [saved])

  const onClick = async (e) => {
    e.stopPropagation()
    if (!user) {
      sessionStorage.setItem('blog.redirect', window.location.hash.slice(1) || '/')
      go('/login')
      return
    }
    if (busy) return
    setBusy(true)
    try {
      const res = await api.toggleSave(id)
      setCur({ saved: res.saved })
      updateArticleSave(id, res.saved)
      onChange?.(res.saved)
    } catch {
      /* 失败静默，状态保持不变 */
    } finally {
      setBusy(false)
    }
  }

  return (
    <button
      type="button"
      className={`${className}${cur.saved ? ' on' : ''}`}
      onClick={onClick}
      disabled={busy}
      style={style}
      aria-label="收藏"
    >
      <span style={{ color: cur.saved ? '#f39c12' : 'inherit' }}>{cur.saved ? '★' : '☆'}</span>
      <b>{cur.saved ? '已收藏' : label || '收藏'}</b>
      {sublabel ? <i>{sublabel}</i> : null}
    </button>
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
              <LikeButton id={article.id} liked={article.likedByMe} count={article.likes} style={cardLikeStyle} />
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

// 右侧信息栏（传 author 时展示该作者的信息与文章）
export function Sidebar({ onOpen, author }) {
  const [profile] = useProfile()
  const { user } = useAuth() // 登录用户：资料卡要显示"我"，而不是静态站长资料
  // 这些数据都从后端来，自带缓存；首次加载时为 null，用空数组兜底避免渲染报错
  const [allArticles] = useAsync(loadAllArticles)
  const [siteStats] = useAsync(loadSiteStats)
  const [tagCloud] = useAsync(loadTagCloud)
  const [archives] = useAsync(loadArchives)
  const articles = allArticles || []
  const statsList = siteStats || []
  const tags = tagCloud || []
  const archList = archives || []
  const isAuthorView = Boolean(author)
  const authorArticles = isAuthorView ? articles.filter((a) => a.author === author.id) : articles
  const latest = authorArticles.slice(0, 5)
  const maxTag = tags.length ? Math.max(...tags.map(([, n]) => n)) : 1

  // 资料卡展示谁：作者页→被访问的作者；其余→登录用户优先，未登录回退站长
  const who = isAuthorView
    ? { name: author.name, avatar: author.avatar, bio: author.bio, following: author.following, followers: author.followers }
    : resolveDisplayProfile(user, profile)

  // 统计口径：作者页→该作者；登录用户→该用户自己的文章；游客→站长资料里的站点统计
  const stats = isAuthorView
    ? {
        articles: authorArticles.length,
        views: authorArticles.reduce((s, a) => s + a.views, 0),
        likes: authorArticles.reduce((s, a) => s + a.likes, 0)
      }
    : user
      ? (() => {
          // a.author 在 adapter 里被转成了字符串（String(a.author.id)），而 user.id 是数字，
          // 直接 === 永远匹配不到 → 文章/点赞/访问量统计全是 0。统一转字符串再比较。
          const mine = articles.filter((a) => a.author === String(user.id))
          return {
            articles: mine.length,
            views: mine.reduce((s, a) => s + a.views, 0),
            likes: mine.reduce((s, a) => s + a.likes, 0)
          }
        })()
      : profile.stats

  return (
    <aside className="sidebar">
      {/* 个人资料卡展示的是「某个用户」：要么是登录用户本人，要么是作者页被访问的作者。
          游客（未登录且非作者页）没有可展示的用户，整块不渲染，避免显示站长假装已登录。 */}
      {(user || isAuthorView) && (
        <Reveal className="widget profile-widget">
        <span className="profile-cover" aria-hidden="true" />
        <img className="avatar-lg" src={who.avatar} alt={who.name} />
        <h3>{who.name}</h3>
        <p className="widget-text">{who.bio}</p>
        <div className="profile-social-cards">
          <div>
            <strong>{(who.following ?? 0).toLocaleString()}</strong>
            <span>关注</span>
          </div>
          <div>
            <strong>{(who.followers ?? 0).toLocaleString()}</strong>
            <span>粉丝</span>
          </div>
        </div>
        <div className="profile-stats">
          <div>
            <span>📖 文章</span>
            <strong>{stats.articles}</strong>
          </div>
          <div>
            <span>💗 点赞</span>
            <strong>{stats.likes}</strong>
          </div>
          <div>
            <span>🔥 访问量</span>
            <strong>{(stats.views / 1000).toFixed(1)}k</strong>
          </div>
        </div>
        </Reveal>
      )}

      <Reveal className="widget">
        <p className="widget-title">站点统计</p>
        <div className="stat-grid">
          {statsList.map(([label, value]) => (
            <StatItem label={label} value={value} key={label} />
          ))}
        </div>
      </Reveal>

      <Reveal className="widget">
        <p className="widget-title">标签云</p>
        <div className="tag-cloud">
          {tags.map(([name, count]) => (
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
          {archList.map(([label, count]) => (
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
