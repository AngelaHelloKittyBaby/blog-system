import { useMemo, useState } from 'react'
import { PageHead, Reveal, Sidebar } from '../components'
import { currentUser } from '../data'
import { useGuestbook } from '../hooks'
import { useAsync } from '../api/hooks'
import { loadAllArticles, loadAuthor, loadCategoryTuples } from '../api/store'

export default function Author({ id, onOpen }) {
  // 作者信息 + TA 的文章 + 分类（用于左侧分类筛选栏），都来自后端
  const [author, authorLoading] = useAsync(() => loadAuthor(id), [id])
  const [articles] = useAsync(loadAllArticles)
  const [categories] = useAsync(loadCategoryTuples)
  const list = articles || []
  const cats = categories || []

  // route 的 id 是字符串，文章里 author 字段也是 String(author.id)，直接匹配
  const authorArticles = useMemo(
    () => list.filter((a) => a.author === String(id)).sort((a, b) => (a.date < b.date ? 1 : -1)),
    [list, id]
  )

  const [messages, addMessage] = useGuestbook(id)
  const [guestText, setGuestText] = useState('')
  const [activeCategory, setActiveCategory] = useState('all')

  const catCounts = useMemo(() => {
    const map = new Map()
    authorArticles.forEach((a) => map.set(a.slug, (map.get(a.slug) || 0) + 1))
    return map
  }, [authorArticles])

  const visibleArticles =
    activeCategory === 'all' ? authorArticles : authorArticles.filter((a) => a.slug === activeCategory)

  const submitMessage = (e) => {
    e.preventDefault()
    const text = guestText.trim()
    if (!text || !author) return
    addMessage({
      name: currentUser.name,
      text: text.slice(0, 120),
      date: new Date().toISOString().slice(0, 10)
    })
    setGuestText('')
  }

  // 加载中先占位，避免把「还没加载完」误判成「找不到作者」
  if (authorLoading) {
    return (
      <div className="home-layout">
        <div className="home-main">
          <section className="section">
            <div className="notfound">
              <h2>加载中…</h2>
            </div>
          </section>
        </div>
        <Sidebar onOpen={onOpen} />
      </div>
    )
  }

  if (!author) {
    return (
      <div className="home-layout">
        <div className="home-main">
          <section className="section">
            <div className="notfound">
              <h2>找不到这位作者</h2>
              <a className="btn primary" href="#/articles">
                返回文章列表
              </a>
            </div>
          </section>
        </div>
        <Sidebar onOpen={onOpen} />
      </div>
    )
  }

  const viewsTotal = authorArticles.reduce((s, a) => s + a.views, 0)
  const likesTotal = authorArticles.reduce((s, a) => s + a.likes, 0)

  return (
    <div className="home-layout with-rail">
      <div className="rail-col">
        <Reveal className="cat-rail">
          <p className="rail-title">文章分类</p>
          <button
            className={activeCategory === 'all' ? 'active' : ''}
            onClick={() => setActiveCategory('all')}
          >
            <span>全部文章</span>
            <i>{authorArticles.length}</i>
          </button>
          {cats
            .filter(([, slug]) => catCounts.get(slug))
            .map(([name, slug]) => (
              <button
                key={slug}
                className={activeCategory === slug ? 'active' : ''}
                onClick={() => setActiveCategory(slug)}
              >
                <span>{name}</span>
                <i>{catCounts.get(slug)}</i>
              </button>
            ))}
        </Reveal>

        <Reveal className="guestbook-card rail-guestbook" delay={60}>
          <div className="guestbook-head">
            <p className="widget-title">留言板</p>
            <span className="guestbook-count">{messages.length}</span>
          </div>

          <form className="guestbook-form" onSubmit={submitMessage}>
            <textarea
              className="guestbook-text"
              rows={2}
              placeholder={`给 ${author.name} 留言吧，留言会化作音符哦～`}
              value={guestText}
              maxLength={120}
              onChange={(e) => setGuestText(e.target.value)}
            />
            <div className="guestbook-actions">
              <span className="guestbook-hint">💡 打开右下角播放器可看到音符</span>
              <button className="btn primary" type="submit" disabled={!guestText.trim()}>
                发送
              </button>
            </div>
          </form>

          <ul className="guestbook-list">
            {messages.map((m, i) => (
              <li className="guestbook-item" key={i}>
                <img className="guestbook-avatar" src={currentUser.avatar} alt="" />
                <div className="guestbook-body">
                  <div className="guestbook-meta">
                    <strong>{m.name}</strong>
                    <span>{m.date}</span>
                  </div>
                  <p>{m.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </Reveal>
      </div>

      <div className="home-main">
        <section className="section">
          <button
            className="back-link author-back"
            type="button"
            onClick={() => {
              if (window.history.length > 1) window.history.back()
              else window.location.hash = '#/'
            }}
          >
            ← 返回
          </button>

          <PageHead kicker="AUTHOR" title="作者主页" desc="查看这位作者发布的全部文章。" />

          <Reveal className="author-hero">
            <div className="author-hero-cover" aria-hidden="true" />
            <div className="author-hero-body">
              <img className="avatar-lg" src={author.avatar} alt={author.name} />
              <div className="author-hero-info">
                <h2>{author.name}</h2>
                <p className="author-role">{author.role}</p>
                {author.bio && <p className="author-bio">{author.bio}</p>}
                <div className="author-hero-stats">
                  <span>📖 {authorArticles.length} 篇文章</span>
                  <span>◷ {viewsTotal.toLocaleString()} 总阅读</span>
                  <span>♡ {likesTotal} 次点赞</span>
                </div>
              </div>
            </div>
          </Reveal>

          <div className="list-label">
            <span>{author.name} 的文章</span>
            <i>{visibleArticles.length} 篇</i>
          </div>

          <div className="article-list">
            {visibleArticles.map((a, i) => (
              <Reveal className="author-article-item" delay={(i % 4) * 60} key={a.id}>
                <article onClick={() => onOpen(a)}>
                  <div className="author-article-date">
                    {a.date.slice(0, 7).replace('-', ' 年 ')} 月
                    <div className="author-article-day">{a.date.slice(-2)}</div>
                  </div>
                  <img className="author-article-cover" src={a.cover} alt={a.title} loading="lazy" />
                  <div className="author-article-body">
                    <span className="tag">{a.category}</span>
                    <h4>{a.title}</h4>
                    <p>{a.summary}</p>
                    <div className="metrics">
                      <span>◷ {a.views.toLocaleString()}</span>
                      <span>♡ {a.likes}</span>
                    </div>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>

          {visibleArticles.length === 0 && (
            <div className="archive-empty">
              <p>这个分类下暂时还没有文章哦～</p>
            </div>
          )}
        </section>
      </div>

      <Sidebar onOpen={onOpen} author={author} />
    </div>
  )
}
