import { useEffect, useMemo, useState } from 'react'
import { ArticleCard, PageHead, Reveal, Sidebar } from '../components'
import { loadAllArticles, loadCategoryTuples } from '../api/store'
import { useAsync } from '../api/hooks'

export default function Articles({ query, active, onActive, onClearQuery, onOpen }) {
  // 文章列表 + 分类栏都从后端加载；list 是 data.js 形状，渲染逻辑不用改
  const [list, setList] = useState([])
  const [loading, setLoading] = useState(true)
  const [categories] = useAsync(loadCategoryTuples)
  const cats = categories || []

  useEffect(() => {
    let alive = true
    loadAllArticles()
      .then((l) => {
        if (alive) {
          setList(l)
          setLoading(false)
        }
      })
      .catch(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [])

  const filtered = useMemo(
    () =>
      list.filter(
        (a) =>
          (active === 'all' || a.slug === active) &&
          (!query ||
            `${a.title}${a.summary}${a.tags.join('')}`.toLowerCase().includes(query.toLowerCase()))
      ),
    [list, active, query]
  )

  return (
    <div className="home-layout with-rail">
      <Reveal className="cat-rail">
        <p className="rail-title">文章分类</p>
        {cats.map(([name, slug]) => (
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
            <span>{cats.find(([, s]) => s === active)?.[0]}</span>
            <i>{filtered.length} 篇文章</i>
            {query && (
              <button className="clear-query" onClick={onClearQuery}>
                清除搜索「{query}」✕
              </button>
            )}
          </div>

          {loading ? (
            <p className="empty">加载中…</p>
          ) : (
            <div className="article-list">
              {filtered.map((a, i) => (
                <ArticleCard article={a} index={i} key={a.id} onOpen={onOpen} />
              ))}
            </div>
          )}
          {!loading && !filtered.length && <p className="empty">没有找到相关文章</p>}
        </section>
      </div>

      <Sidebar onOpen={onOpen} />
    </div>
  )
}
