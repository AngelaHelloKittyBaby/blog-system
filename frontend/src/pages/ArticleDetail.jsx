import { useEffect, useState } from 'react'
import { Reveal } from '../components'
import { articles as oldArticles, communityAuthors, currentUser } from '../data'
import { go, useStoredList } from '../hooks'
import { readJSON, writeJSON } from '../lib/storage'
import { loadAllArticles, loadArticle } from '../api/store'

const authorMap = Object.fromEntries(communityAuthors.map((a) => [a.id, a]))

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
  // 文章从后端异步加载：
  //   - 数字 id（如 2）→ 调后端接口拿详情（含正文 content）
  //   - 非数字 id（首页/归档等页面还在用 data.js 的旧链接）→ 回退到 data.js 查找
  // 等全部页面迁到 API 后，非数字分支可以删掉
  const [article, setArticle] = useState(null)
  const [list, setList] = useState([]) // 当前文章列表，用来算上一篇/下一篇
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true
    setLoading(true)
    const numeric = /^\d+$/.test(id)
    ;(async () => {
      try {
        if (numeric) {
          const all = await loadAllArticles()
          if (!alive) return
          setList(all)
          const detail = await loadArticle(id) // 拿正文
          if (!alive) return
          setArticle(detail)
        } else {
          setList(oldArticles)
          setArticle(oldArticles.find((a) => a.id === id) || null)
        }
      } catch {
        if (!alive) setArticle(null) // 404 等错误 → 显示"找不到这篇文章"
      } finally {
        if (alive) setLoading(false)
      }
    })()
    return () => {
      alive = false
    }
  }, [id])

  const index = list.findIndex((a) => a.id === article?.id)
  const prev = index > 0 ? list[index - 1] : null
  const next = index >= 0 && index < list.length - 1 ? list[index + 1] : null

  const [activeId, setActiveId] = useState('')
  const [liked, setLiked] = useState(() => readJSON(`blog.liked.${id}`, false))
  const [saved, setSaved] = useState(() => readJSON(`blog.saved.${id}`, false))
  const [comments, addComment] = useStoredList(`blog.comments.${id}`, [])
  const [commentText, setCommentText] = useState('')

  useEffect(() => {
    setLiked(readJSON(`blog.liked.${id}`, false))
    setSaved(readJSON(`blog.saved.${id}`, false))
    setCommentText('')
  }, [id])

  const toggleLike = () => {
    const v = !liked
    setLiked(v)
    writeJSON(`blog.liked.${id}`, v)
  }

  const toggleSave = () => {
    const v = !saved
    setSaved(v)
    writeJSON(`blog.saved.${id}`, v)
  }

  const submitComment = (e) => {
    e.preventDefault()
    const text = commentText.trim()
    if (!text) return
    addComment({
      name: currentUser.name,
      text: text.slice(0, 200),
      date: new Date().toISOString().slice(0, 10)
    })
    setCommentText('')
  }

  // 后端文章自带 authorObj；旧 data.js 文章没有，用 authorMap 按用户名查
  const author = article ? article.authorObj || authorMap[article.author] : null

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

  if (loading) {
    return (
      <div className="notfound">
        <h2>加载中…</h2>
      </div>
    )
  }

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

          {author && (
            <a className="article-author-bar" href={`#/author/${author.id}`} onClick={(e) => {
              e.preventDefault()
              go(`/author/${author.id}`)
            }}>
              <img src={author.avatar} alt={author.name} />
              <div>
                <strong>{author.name}</strong>
                <span>{author.role}</span>
              </div>
              <em>查看他的文章 →</em>
            </a>
          )}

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

      <section className="article-engage">
        <div className="engage-bar">
          <button className={`engage-btn${liked ? ' on' : ''}`} onClick={toggleLike}>
            <span>{liked ? '💗' : '♡'}</span>
            <b>{article.likes + (liked ? 1 : 0)}</b>
            <i>点赞</i>
          </button>
          <button className={`engage-btn${saved ? ' on' : ''}`} onClick={toggleSave}>
            <span>{saved ? '★' : '☆'}</span>
            <b>{saved ? '已收藏' : '收藏'}</b>
            <i>稍后再读</i>
          </button>
          <a
            className="engage-btn"
            href="#comments"
            onClick={(e) => {
              e.preventDefault()
              document.getElementById('comments')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            }}
          >
            <span>💬</span>
            <b>{comments.length}</b>
            <i>评论</i>
          </a>
        </div>

        <div className="comment-block" id="comments">
          <div className="comment-head">
            <p className="comment-title">
              评论 <span>{comments.length}</span>
            </p>
          </div>

          <form className="comment-form" onSubmit={submitComment}>
            <div className="comment-as">
              <img src={currentUser.avatar} alt="" />
              <span>{currentUser.name}</span>
            </div>
            <textarea
              rows={3}
              placeholder="说点什么吧，友善的评论是冬日里的暖阳～"
              value={commentText}
              maxLength={200}
              onChange={(e) => setCommentText(e.target.value)}
            />
            <div className="comment-form-foot">
              <span>{commentText.length}/200</span>
              <button className="btn primary" type="submit" disabled={!commentText.trim()}>
                发表评论
              </button>
            </div>
          </form>

          <ul className="comment-list">
            {comments.length === 0 && <li className="comment-empty">还没有评论，来抢第一个沙发吧～</li>}
            {comments.map((c, i) => (
              <li className="comment-item" key={i}>
                <img src={currentUser.avatar} alt="" />
                <div>
                  <div className="comment-meta">
                    <strong>{c.name}</strong>
                    <span>{c.date}</span>
                  </div>
                  <p>{c.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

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
