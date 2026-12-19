import { useCountUp, useProfile, useReveal } from '../hooks'
import { Reveal } from './motion'
import { useAsync } from '../api/hooks'
import { loadAllArticles, loadArchives, loadSiteStats, loadTagCloud } from '../api/store'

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

// 右侧信息栏（传 author 时展示该作者的信息与文章）
export function Sidebar({ onOpen, author }) {
  const [profile] = useProfile()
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

  const who = isAuthorView
    ? { name: author.name, avatar: author.avatar, bio: author.bio, following: author.following, followers: author.followers }
    : profile

  const stats = isAuthorView
    ? {
        articles: authorArticles.length,
        views: authorArticles.reduce((s, a) => s + a.views, 0),
        likes: authorArticles.reduce((s, a) => s + a.likes, 0)
      }
    : profile.stats

  return (
    <aside className="sidebar">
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
