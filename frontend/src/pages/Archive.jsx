import { useMemo, useState } from 'react'
import { PageHead, Reveal, Sidebar } from '../components'
import { articles, communityAuthors } from '../data'

const authorMap = Object.fromEntries(communityAuthors.map((a) => [a.id, a]))

const ALL_AUTHORS = { id: 'all', name: '全部作者', avatar: null, role: '' }

export default function Archive({ onOpen }) {
  const [activeAuthor, setActiveAuthor] = useState('all')
  const [sortBy, setSortBy] = useState('date')

  const filtered = useMemo(() => {
    let list = [...articles]
    if (activeAuthor !== 'all') list = list.filter((a) => a.author === activeAuthor)
    if (sortBy === 'date') list.sort((a, b) => (a.date < b.date ? 1 : -1))
    if (sortBy === 'views') list.sort((a, b) => b.views - a.views)
    if (sortBy === 'likes') list.sort((a, b) => b.likes - a.likes)
    return list
  }, [activeAuthor, sortBy])

  const authorCounts = useMemo(() => {
    const map = new Map()
    articles.forEach((a) => map.set(a.author, (map.get(a.author) || 0) + 1))
    return map
  }, [])

  return (
    <div className="home-layout">
      <div className="home-main">
        <section className="section">
          <PageHead
            kicker="COMMUNITY"
            title="社区文章广场"
            desc="汇聚所有人在这个博客系统里发布的文章，按作者浏览，按热度排序。"
          />

          <Reveal className="archive-filters">
            <div className="author-chips">
              <button
                className={`author-chip${activeAuthor === 'all' ? ' active' : ''}`}
                onClick={() => setActiveAuthor('all')}
              >
                <span className="chip-emoji">🌐</span>
                <span>全部作者</span>
                <i>{articles.length}</i>
              </button>
              {communityAuthors.map((author) => {
                const count = authorCounts.get(author.id) || 0
                return (
                  <button
                    key={author.id}
                    className={`author-chip${activeAuthor === author.id ? ' active' : ''}`}
                    onClick={() => setActiveAuthor(author.id)}
                    title={author.role}
                  >
                    <img src={author.avatar} alt={author.name} />
                    <span>{author.name}</span>
                    <i>{count}</i>
                  </button>
                )
              })}
            </div>

            <div className="sort-tabs">
              {[
                { k: 'date', label: '最新发布', icon: '🕐' },
                { k: 'views', label: '最多浏览', icon: '🔥' },
                { k: 'likes', label: '最多点赞', icon: '💗' }
              ].map((t) => (
                <button
                  key={t.k}
                  className={`sort-tab${sortBy === t.k ? ' active' : ''}`}
                  onClick={() => setSortBy(t.k)}
                >
                  <span>{t.icon}</span>
                  {t.label}
                </button>
              ))}
            </div>
          </Reveal>

          <div className="archive-stats-bar">
            <span>
              共 <strong>{filtered.length}</strong> 篇文章
            </span>
            {activeAuthor !== 'all' && (
              <span className="filter-hint">
                筛选：<strong>{authorMap[activeAuthor]?.name}</strong>
                <button className="clear-filter" onClick={() => setActiveAuthor('all')}>
                  ✕
                </button>
              </span>
            )}
          </div>

          <div className="archive-grid">
            {filtered.map((a, i) => {
              const author = authorMap[a.author]
              return (
                <Reveal className="archive-post" key={a.id} delay={(i % 6) * 60}>
                  <article onClick={() => onOpen(a)}>
                    <div className="archive-post-cover">
                      <img src={a.cover} alt={a.title} loading="lazy" />
                      {a.pinned && <span className="pin">置顶</span>}
                      <span className="archive-post-category">{a.category}</span>
                    </div>
                    <div className="archive-post-body">
                      <h3>{a.title}</h3>
                      <p>{a.summary}</p>
                      <div className="archive-post-author">
                        {author && (
                          <>
                            <img src={author.avatar} alt={author.name} />
                            <span className="author-name">{author.name}</span>
                            <span className="author-dot">·</span>
                          </>
                        )}
                        <span className="archive-post-date">{a.date}</span>
                      </div>
                      <div className="archive-post-footer">
                        <div className="tags">
                          {a.tags.slice(0, 3).map((t) => (
                            <span key={t}>#{t}</span>
                          ))}
                        </div>
                        <div className="metrics">
                          <span>◷ {a.views.toLocaleString()}</span>
                          <span>♡ {a.likes}</span>
                        </div>
                      </div>
                    </div>
                  </article>
                </Reveal>
              )
            })}
          </div>

          {filtered.length === 0 && (
            <div className="archive-empty">
              <p>这个作者暂时还没有发布文章哦～</p>
            </div>
          )}
        </section>
      </div>

      <Sidebar onOpen={onOpen} />
    </div>
  )
}
