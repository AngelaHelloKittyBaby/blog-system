import { useEffect, useState } from 'react'
import { Reveal } from '../components'
import { articles } from '../data'

function Block({ block, id }) {
  switch (block.t) {
    case 'h2':
      return <h2 id={id}>{block.v}</h2>
    case 'h3':
      return <h3>{block.v}</h3>
    case 'ul':
      return (
        <ul>
          {block.items.map((it, i) => (
            <li key={i}>{it}</li>
          ))}
        </ul>
      )
    case 'quote':
      return <blockquote>{block.v}</blockquote>
    case 'code':
      return (
        <div className="code-block">
          <div className="code-head">
            <span>{block.lang}</span>
          </div>
          <pre>
            <code>{block.v}</code>
          </pre>
        </div>
      )
    default:
      return <p>{block.v}</p>
  }
}

export default function ArticleDetail({ id, onOpen }) {
  const index = articles.findIndex((a) => a.id === id)
  const article = articles[index]
  const prev = index > 0 ? articles[index - 1] : null
  const next = index >= 0 && index < articles.length - 1 ? articles[index + 1] : null

  const [activeId, setActiveId] = useState('')

  const headings = article
    ? article.content.filter((b) => b.t === 'h2').map((b, i) => ({ id: `sec-${i}`, text: b.v }))
    : []

  useEffect(() => {
    if (!headings.length) return
    const els = headings.map((h) => document.getElementById(h.id)).filter(Boolean)
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) setActiveId(e.target.id)
        })
      },
      { rootMargin: '-20% 0px -70% 0px', threshold: 0 }
    )
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [article?.id])

  if (!article) {
    return (
      <div className="notfound">
        <h2>找不到这篇文章</h2>
        <a className="btn primary" href="#/">
          返回首页
        </a>
      </div>
    )
  }

  let hIndex = -1
  const body = article.content.map((b, i) => {
    if (b.t === 'h2') {
      hIndex += 1
      return <Block block={b} id={`sec-${hIndex}`} key={i} />
    }
    return <Block block={b} key={i} />
  })

  return (
    <div className="article-page">
      <div className="article-hero">
        <div className="article-hero-bg" aria-hidden="true" />
        <Reveal className="article-hero-inner">
          <a className="back-link" href="#/">
            ← 返回文章列表
          </a>
          <div className="article-meta">
            <span className={`tag tag-${article.slug}`}>{article.category}</span>
            <span>{article.date}</span>
            <span>{article.reading} 分钟读完</span>
          </div>
          <h1>{article.title}</h1>
          <p className="article-lead">{article.summary}</p>
          <div className="article-hero-foot">
            <div className="tags">
              {article.tags.map((t) => (
                <span key={t}>#{t}</span>
              ))}
            </div>
            <div className="metrics">
              <span>◷ {article.views.toLocaleString()} 阅读</span>
              <span>♡ {article.likes} 点赞</span>
            </div>
          </div>
        </Reveal>
      </div>

      <div className="article-layout">
        <article className="prose">{body}</article>

        <aside className="toc">
          <div className="toc-inner">
            <p className="toc-title">目录</p>
            <nav>
              {headings.map((h) => (
                <a
                  key={h.id}
                  href={`#${h.id}`}
                  className={activeId === h.id ? 'active' : ''}
                  onClick={(e) => {
                    e.preventDefault()
                    document
                      .getElementById(h.id)
                      ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                  }}
                >
                  {h.text}
                </a>
              ))}
            </nav>
          </div>
        </aside>
      </div>

      <div className="article-nav">
        {prev ? (
          <button className="nav-card" onClick={() => onOpen(prev)}>
            <small>上一篇</small>
            <span>{prev.title}</span>
          </button>
        ) : (
          <span className="nav-card disabled" />
        )}
        {next ? (
          <button className="nav-card next" onClick={() => onOpen(next)}>
            <small>下一篇</small>
            <span>{next.title}</span>
          </button>
        ) : (
          <span className="nav-card disabled" />
        )}
      </div>
    </div>
  )
}
