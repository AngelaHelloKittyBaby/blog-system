import { useMemo } from 'react'
import { ArticleCard, PageHead, Reveal, Sidebar } from '../components'
import { articles, categories } from '../data'

export default function Articles({ query, active, onActive, onClearQuery, onOpen }) {
  const filtered = useMemo(
    () =>
      articles.filter(
        (a) =>
          (active === 'all' || a.slug === active) &&
          (!query ||
            `${a.title}${a.summary}${a.tags.join('')}`.toLowerCase().includes(query.toLowerCase()))
      ),
    [active, query]
  )

  return (
    <div className="home-layout with-rail">
      <Reveal className="cat-rail">
        <p className="rail-title">文章分类</p>
        {categories.map(([name, slug]) => (
          <button
            key={slug}
            className={active === slug ? 'active' : ''}
            onClick={() => onActive(slug)}
          >
            {name}
          </button>
        ))}
      </Reveal>

      <div className="home-main">
        <section className="section">
          <PageHead kicker="ARTICLES" title="全部文章" desc="按分类浏览，或使用顶部搜索框查找关键词。" />

          <div className="list-label">
            <span>{categories.find(([, s]) => s === active)?.[0]}</span>
            <i>{filtered.length} 篇文章</i>
            {query && (
              <button className="clear-query" onClick={onClearQuery}>
                清除搜索「{query}」✕
              </button>
            )}
          </div>

          <div className="article-list">
            {filtered.map((a, i) => (
              <ArticleCard article={a} index={i} key={a.id} onOpen={onOpen} />
            ))}
          </div>
          {!filtered.length && <p className="empty">没有找到相关文章</p>}
        </section>
      </div>

      <Sidebar onOpen={onOpen} />
    </div>
  )
}
