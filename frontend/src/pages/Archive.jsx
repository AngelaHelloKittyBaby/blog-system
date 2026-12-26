import { useEffect, useMemo, useState } from 'react'
import { PageHead, Reveal, Sidebar } from '../components'
import { useAsync } from '../api/hooks'
import { loadAllArticles, loadAuthorList, loadCategoryTuples } from '../api/store'

export default function Archive({ route, onOpen }) {
  // 支持从分类页带参跳入：#/archive?cat=go → 进来就按 go 分类筛选
  const [activeCategory, setActiveCategory] = useState(route?.query?.cat || 'all')
  const [sortBy, setSortBy] = useState('date')

  // 路由上的 cat 变化时（比如在分类页换了一个分类再跳过来）同步筛选
  useEffect(() => {
    if (route?.query?.cat) setActiveCategory(route.query.cat)
  }, [route?.query?.cat])

  // 归档页数据：文章列表 + 分类 + 作者（用于显示每篇文章的作者头像/名字）
  const [articles, aLoading] = useAsync(loadAllArticles)
  const [categories, cLoading] = useAsync(loadCategoryTuples)
  const [authors] = useAsync(loadAuthorList)
  const loading = aLoading || cLoading
  const list = articles || []
  const cats = categories || []
  const authorMap = Object.fromEntries((authors || []).map((a) => [a.id, a]))

  const filtered = useMemo(() => {
    let l = [...list]
    if (activeCategory !== 'all') l = l.filter((a) => a.slug === activeCategory)
    if (sortBy === 'date') l.sort((a, b) => (a.date < b.date ? 1 : -1))
    if (sortBy === 'views') l.sort((a, b) => b.views - a.views)
    if (sortBy === 'likes') l.sort((a, b) => b.likes - a.likes)
    return l
  }, [list, activeCategory, sortBy])

  const catCounts = useMemo(() => {
    const map = new Map()
    list.forEach((a) => map.set(a.slug, (map.get(a.slug) || 0) + 1))
    return map
  }, [list])

  return (
    <div className="home-layout with-rail">
      <Reveal className="cat-rail">
        <p className="rail-title">文章分类</p>
        {cats.map(([name, slug]) => (
          <button
            key={slug}
            className={activeCategory === slug ? 'active' : ''}
            onClick={() => setActiveCategory(slug)}
          >
            <span>{name}</span>
            <i>{catCounts.get(slug) || 0}</i>
          </button>
        ))}
      </Reveal>

      <div className="home-main">
        <section className="section">
          <PageHead
            kicker="ARCHIVE"
            title="文章归档"
            desc="按分类浏览所有文章，或使用排序切换到热门、最新。"
          />

          <Reveal className="archive-filters">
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
            {activeCategory !== 'all' && (
              <span className="filter-hint">
                分类：<strong>{cats.find(([, s]) => s === activeCategory)?.[0]}</strong>
                <button className="clear-filter" onClick={() => setActiveCategory('all')}>
                  ✕
                </button>
              </span>
            )}
          </div>

          {loading ? (
            <p className="empty">加载中…</p>
          ) : (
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
          )}

          {!loading && filtered.length === 0 && (
            <div className="archive-empty">
              <p>这个分类下暂时还没有文章哦～</p>
            </div>
          )}
        </section>
      </div>

      <Sidebar onOpen={onOpen} />
    </div>
  )
}
