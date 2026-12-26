import { PageHead, Reveal, Sidebar } from '../components'
import { useAsync } from '../api/hooks'
import { loadAllArticles, loadCategoryTuples } from '../api/store'
import { go } from '../hooks'

export default function Categories({ onOpen }) {
  // 分类列表 + 文章列表（用于统计每个分类的文章数），都来自后端
  const [categories] = useAsync(loadCategoryTuples)
  const [articles] = useAsync(loadAllArticles)
  const list = (categories || []).filter(([, slug]) => slug !== 'all')
  const allArticles = articles || []
  const count = (slug) => allArticles.filter((a) => a.slug === slug).length
  const loading = !categories

  const colors = [
    '#ffd3e2',
    '#c8e7ff',
    '#d4edda',
    '#fff3cd',
    '#e2d5f5',
    '#ffe0cc',
    '#d0f0f0',
    '#ffe4e1',
    '#e8e4ff'
  ]
  const icons = ['💻', '🌐', '🤖', '🐍', '☕', '🗄️', '⚡', '🐳', '🧮']
  const latest = [...allArticles].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 3)

  return (
    <div className="home-layout with-rail">
      <div className="home-main">
        <section className="section">
          <PageHead
            kicker="CATEGORIES"
            title="文章分类"
            desc="按主题快速定位你感兴趣的内容，每个分类都是一个小专栏。"
          />

          {loading ? (
            <p className="empty">加载中…</p>
          ) : (
            <div className="category-grid">
              {list.map(([name, slug], i) => (
                <Reveal
                  className="category-card"
                  key={slug}
                  delay={i * 80}
                  // 点分类卡片 → 跳到归档页并按该分类筛选（文章列表已并入归档）
                  onClick={() => go(`/archive?cat=${slug}`)}
                >
                  <div
                    className="category-card-bg"
                    style={{ background: colors[i % colors.length] }}
                  >
                    {icons[i % icons.length]}
                  </div>
                  <div className="category-card-body">
                    <h3>{name}</h3>
                    <p className="category-desc">探索「{name}」相关的技术文章与实践笔记</p>
                    <div className="category-card-footer">
                      <span className="count">{count(slug)} 篇文章</span>
                      <span className="arrow">→</span>
                    </div>
                  </div>
                </Reveal>
              ))}
            </div>
          )}

          <div className="section-latest-mini">
            <h3 className="mini-title">📌 最新文章</h3>
            <div className="mini-list">
              {latest.map((a) => (
                <Reveal className="mini-item" key={a.id} onClick={() => onOpen(a)}>
                  <div className="mini-thumb">
                    <img src={a.cover} alt={a.title} loading="lazy" />
                  </div>
                  <div className="mini-info">
                    <h4>{a.title}</h4>
                    <span className="mini-meta">
                      {a.category} · {a.date} · ◷ {a.views.toLocaleString()}
                    </span>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      </div>

      <Sidebar onOpen={onOpen} />
    </div>
  )
}
