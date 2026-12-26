import { useEffect, useState } from 'react'
import { Reveal, useAuth, LikeButton, SaveButton } from '../components'
import { articles as oldArticles, communityAuthors } from '../data'
import { go } from '../hooks'
import { loadAllArticles, loadArticle } from '../api/store'
import { api } from '../api'
import { toCommentTree } from '../api/adapter'

const authorMap = Object.fromEntries(communityAuthors.map((a) => [a.id, a]))

// 评论操作按钮（删除 / 回复）的统一样式：小号、无底色，不抢正文视觉
const opBtnStyle = {
  border: 'none',
  background: 'none',
  color: '#999',
  cursor: 'pointer',
  padding: '0 4px',
  fontSize: 12
}

function Block({ block, id }) {
  switch (block.t) {
    case 'h1':
      return <h1>{block.v}</h1>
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

  // ---- 评论（真实后端）----
  const { user, isAdmin } = useAuth() // 当前登录用户；未登录时 user=null
  const [comments, setComments] = useState([]) // 后端返回的平铺评论列表
  const [commentText, setCommentText] = useState('') // 顶级评论输入框
  const [replyTo, setReplyTo] = useState(null) // 正在回复的顶级评论 id；null=不回复（发顶级）
  const [replyText, setReplyText] = useState('') // 回复输入框
  const [submitting, setSubmitting] = useState(false)
  const [commentErr, setCommentErr] = useState('')

  // 切换文章时重置评论输入（点赞/收藏状态随 article 从后端加载，不用本地重置）
  useEffect(() => {
    setCommentText('')
    setReplyTo(null)
    setReplyText('')
    setCommentErr('')
  }, [id])

  // 加载该文章的评论：只有数字 id 的文章走后端评论接口；旧 data.js 文章没有评论
  useEffect(() => {
    let alive = true
    if (!/^\d+$/.test(id)) {
      setComments([])
      return
    }
    api
      .listComments(id)
      .then((data) => {
        if (alive) setComments(Array.isArray(data) ? data : [])
      })
      .catch(() => {
        if (alive) setComments([])
      })
    return () => {
      alive = false
    }
  }, [id])

  // 重新拉评论列表（发表 / 删除成功后调用，保持列表最新）
  const reloadComments = () => {
    if (!/^\d+$/.test(id)) return
    api
      .listComments(id)
      .then((data) => setComments(Array.isArray(data) ? data : []))
      .catch(() => setComments([]))
  }

  // 发表评论：replyTo 为 null 发顶级，否则回复该顶级评论
  const submitComment = async (e) => {
    e?.preventDefault?.()
    const text = (replyTo !== null ? replyText : commentText).trim()
    if (!text || !user) return
    setSubmitting(true)
    setCommentErr('')
    try {
      const payload = replyTo !== null ? { content: text, parent_id: replyTo } : { content: text }
      await api.createComment(id, payload)
      setCommentText('')
      setReplyTo(null)
      setReplyText('')
      reloadComments()
    } catch (err) {
      setCommentErr(err.message || '发表失败，请重试')
    } finally {
      setSubmitting(false)
    }
  }

  // 删除评论：作者本人 或 admin 可删（删顶级会连带删掉回复，后端事务处理）
  const removeComment = async (commentId) => {
    if (!window.confirm('确定删除这条评论吗？它的回复也会一起删除。')) return
    setSubmitting(true)
    try {
      await api.deleteComment(commentId)
      reloadComments()
    } catch (err) {
      setCommentErr(err.message || '删除失败')
    } finally {
      setSubmitting(false)
    }
  }

  // 判断某条评论是不是「当前登录用户发的」（用 Number 统一类型，避免数字/字符串不等）
  const isMine = (c) => user != null && Number(user.id) === Number(c?.author?.id)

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
          <LikeButton
            id={article.id}
            liked={article.likedByMe}
            count={article.likes}
            className="engage-btn"
            label="点赞"
            onChange={(liked, count) => setArticle((a) => (a ? { ...a, likedByMe: liked, likes: count } : a))}
          />
          <SaveButton
            id={article.id}
            saved={article.savedByMe}
            className="engage-btn"
            label="收藏"
            sublabel="稍后再读"
            onChange={(saved) => setArticle((a) => (a ? { ...a, savedByMe: saved } : a))}
          />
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

          {commentErr && <p style={{ color: '#e74c3c', margin: '0 0 12px' }}>{commentErr}</p>}

          {/* 发表顶级评论：已登录显示表单，未登录引导去登录 */}
          {user ? (
            <form className="comment-form" onSubmit={submitComment}>
              <div className="comment-as">
                <img src={user.avatar} alt="" />
                <span>{user.nickname}</span>
              </div>
              <textarea
                rows={3}
                placeholder="说点什么吧，友善的评论是冬日里的暖阳～"
                value={commentText}
                maxLength={1000}
                onChange={(e) => setCommentText(e.target.value)}
              />
              <div className="comment-form-foot">
                <span>{commentText.length}/1000</span>
                <button className="btn primary" type="submit" disabled={!commentText.trim() || submitting}>
                  {submitting ? '发表中…' : '发表评论'}
                </button>
              </div>
            </form>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
              <span>登录后即可发表评论</span>
              <a
                className="btn primary"
                href="#/login"
                onClick={(e) => {
                  e.preventDefault()
                  go('/login')
                }}
              >
                去登录
              </a>
            </div>
          )}

          <ul className="comment-list">
            {comments.length === 0 && <li className="comment-empty">还没有评论，来抢第一个沙发吧～</li>}
            {/* 后端返回平铺列表，toCommentTree 组两级树：顶级评论 + 其下 replies */}
            {toCommentTree(comments).map((c) => (
              <li className="comment-item" key={c.id}>
                <img src={c.author?.avatar || ''} alt="" />
                <div style={{ flex: 1 }}>
                  <div className="comment-meta">
                    <strong>{c.author?.nickname || '匿名用户'}</strong>
                    <span>{String(c.created_at || '').slice(0, 10)}</span>
                    {/* 删除：作者本人 或 admin 可见 */}
                    {(isMine(c) || isAdmin) && (
                      <button type="button" style={opBtnStyle} onClick={() => removeComment(c.id)} disabled={submitting}>
                        删除
                      </button>
                    )}
                    {/* 回复：登录用户都能回复顶级评论 */}
                    {user && (
                      <button
                        type="button"
                        style={opBtnStyle}
                        onClick={() => {
                          setReplyTo(replyTo === c.id ? null : c.id)
                          setReplyText('')
                        }}
                      >
                        {replyTo === c.id ? '取消' : '回复'}
                      </button>
                    )}
                  </div>
                  <p>{c.content}</p>

                  {/* 回复输入框：点了这条的「回复」才展开 */}
                  {replyTo === c.id && user && (
                    <form className="comment-form" style={{ marginTop: 8 }} onSubmit={submitComment}>
                      <textarea
                        rows={2}
                        placeholder={`回复 ${c.author?.nickname || ''}…`}
                        value={replyText}
                        maxLength={1000}
                        onChange={(e) => setReplyText(e.target.value)}
                      />
                      <div className="comment-form-foot">
                        <button className="btn primary" type="submit" disabled={!replyText.trim() || submitting}>
                          {submitting ? '发送中…' : '发送回复'}
                        </button>
                      </div>
                    </form>
                  )}

                  {/* 该顶级评论下的回复列表 */}
                  {c.replies.length > 0 && (
                    <ul className="comment-list" style={{ marginTop: 12, paddingLeft: 20 }}>
                      {c.replies.map((r) => (
                        <li className="comment-item" key={r.id} style={{ padding: '8px 0' }}>
                          <img src={r.author?.avatar || ''} alt="" />
                          <div style={{ flex: 1 }}>
                            <div className="comment-meta">
                              <strong>{r.author?.nickname || '匿名用户'}</strong>
                              <span>{String(r.created_at || '').slice(0, 10)}</span>
                              {(isMine(r) || isAdmin) && (
                                <button type="button" style={opBtnStyle} onClick={() => removeComment(r.id)} disabled={submitting}>
                                  删除
                                </button>
                              )}
                            </div>
                            <p>
                              <em style={{ color: '#888' }}>回复 @{c.author?.nickname || ''}：</em>
                              {r.content}
                            </p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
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
