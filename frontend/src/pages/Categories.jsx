import { PageHead, Reveal, Sidebar } from '../components'
import { articles, categories } from '../data'
import { go } from '../hooks'

export default function Categories({ onPick, onOpen }) {
  const list = categories.filter(([, slug]) => slug !== 'all')
  const count = (slug) => articles.filter((a) => a.slug === slug).length

  const pick = (slug) => {
    onPick(slug)
    go('/articles')
  }

  return (
    <div className="home-layout">
      <div className="home-main">
        <section className="section">
          <PageHead kicker="CATEGORIES" title="文章分类" desc="按主题归档，点击卡片查看该分类下的全部文章。" />

          <div className="category-grid">
            {list.map(([name, slug], i) => (
              <Reveal className="category-card" delay={(i % 4) * 60} key={slug}>
                <button className="category-btn" onClick={() => pick(slug)}>
                  <h3>{name}</h3>
                  <p>{count(slug)} 篇文章</p>
                  <span className="category-arrow">→</span>
                </button>
              </Reveal>
            ))}
          </div>
        </section>
      </div>

      <Sidebar onOpen={onOpen} />
    </div>
  )
}
