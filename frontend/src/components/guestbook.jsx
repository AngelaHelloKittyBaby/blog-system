import { useEffect, useState } from 'react'
import { useAuth } from './auth'
import { api } from '../api'
import { toCommentTree } from '../api/adapter'
import { go } from '../hooks'

// 「删除 / 回复」小按钮的统一样式（和文章评论区保持一致）
const opBtnStyle = {
  background: 'none',
  border: 'none',
  color: '#e74c3c',
  cursor: 'pointer',
  fontSize: 12,
  marginLeft: 8
}

function GuestbookAvatar({ src, alt = '' }) {
  const avatar = src && src !== '/default-avatar.png' ? src : '/default-avatar.svg'
  return (
    <img
      src={avatar}
      alt={alt}
      onError={(event) => {
        if (event.currentTarget.dataset.fallbackApplied) return
        event.currentTarget.dataset.fallbackApplied = 'true'
        event.currentTarget.src = '/default-avatar.svg'
      }}
    />
  )
}

// 给某人留言板：后端存储（GET /api/messages?user_id=X），支持两级回复。
// ---------------------------------------------------------------------------
// 为什么做成组件而不是各页各写一份？
//   关于页（给我留言）和作者页（给作者留言）是同一套逻辑：按接收人查、顶级留言带 target_user_id、
//   回复继承接收人、本人/admin 可删。抽成组件避免两处复制粘贴，后端接口也只对接一次。
// 样式复用 .comment-*（文章评论区那套，已经支持嵌套回复），compact=true 时额外套 .guestbook-rail
//   把尺寸缩小，适配左栏 264px 的窄列。
//
// props:
//   targetUserId  接收人 id（给谁留言）；顶级留言会带 target_user_id
//   targetName    接收人昵称，用于占位文案
//   compact       true（默认）→ 左栏紧凑版；false → 全宽版
export default function Guestbook({ targetUserId, targetName, compact = true }) {
  const { user, isAdmin } = useAuth()
  const [messages, setMessages] = useState([]) // 后端返回的平铺列表
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [err, setErr] = useState('')
  const [text, setText] = useState('') // 顶级留言输入
  const [replyTo, setReplyTo] = useState(null) // 当前展开回复框的顶级留言 id
  const [replyText, setReplyText] = useState('') // 回复输入

  // 加载「给 targetUserId」的留言；targetUserId 变化（换作者页）时重新拉
  const load = async () => {
    if (!targetUserId) return
    setLoading(true)
    try {
      const list = await api.listMessages({ user_id: targetUserId })
      setMessages(Array.isArray(list) ? list : [])
      setErr('')
    } catch (e) {
      setErr(e.message ? `加载留言失败：${e.message}` : '加载留言失败，请刷新重试')
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetUserId])

  // 发表：replyTo 不为 null 是回复（只带 parent_id，接收人后端继承），否则是顶级留言（带 target_user_id）
  const submit = async (e) => {
    e.preventDefault()
    if (!user) {
      sessionStorage.setItem('blog.redirect', window.location.hash.replace(/^#/, '/'))
      go('/login')
      return
    }
    const content = (replyTo !== null ? replyText : text).trim()
    if (!content) return
    setSubmitting(true)
    setErr('')
    try {
      const payload =
        replyTo !== null
          ? { content, parent_id: replyTo } // 回复：接收人由 service 继承父留言
          : { content, target_user_id: Number(targetUserId) } // 顶级：必须指定给谁（Number 确保 JSON 是数字，后端 DTO 是 uint）
      await api.createMessage(payload)
      setText('')
      setReplyTo(null)
      setReplyText('')
      // 通知音乐组件等监听者刷新（保留旧事件名，兼容现有 guestbook:update 监听）
      window.dispatchEvent(new Event('guestbook:update'))
      load() // 重新拉列表，新留言出现在最上面
    } catch (e) {
      setErr(e.message || '发表失败，请重试')
    } finally {
      setSubmitting(false)
    }
  }

  // 删除：作者本人或 admin 可删；删顶级会连带删回复（后端事务）
  const remove = async (id) => {
    if (!window.confirm('确定删除这条留言吗？它的回复也会一起删除。')) return
    setSubmitting(true)
    try {
      await api.deleteMessage(id)
      load()
    } catch (e) {
      setErr(e.message || '删除失败')
    } finally {
      setSubmitting(false)
    }
  }

  // 判断是否当前登录用户发的（统一 Number 避免数字/字符串不等）
  const isMine = (m) => user != null && Number(user.id) === Number(m?.author?.id)

  const tree = toCommentTree(messages) // 平铺 → 两级树（和评论同构）
  const blockClass = compact ? 'comment-block guestbook-rail' : 'comment-block'
  const name = targetName || 'TA'

  return (
    <div className={blockClass}>
      <p className="comment-title">
        留言板 <span>{messages.length}</span>
      </p>

      {err && <p style={{ color: '#e74c3c', margin: '0 0 12px', fontSize: 13 }}>{err}</p>}

      {/* 发表顶级留言：已登录显示表单，未登录引导去登录 */}
      {user ? (
        <form className="comment-form" onSubmit={submit}>
          <div className="comment-as">
            <GuestbookAvatar src={user.avatar} />
            <span>{user.nickname}</span>
          </div>
          <textarea
            rows={compact ? 2 : 3}
            placeholder={`给 ${name} 留个言吧～`}
            value={text}
            maxLength={1000}
            onChange={(e) => setText(e.target.value)}
          />
          <div className="comment-form-foot">
            <span>{text.length}/1000</span>
            <button className="btn primary" type="submit" disabled={!text.trim() || submitting}>
              {submitting ? '发送中…' : '发送'}
            </button>
          </div>
        </form>
      ) : (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16, fontSize: 13 }}>
          <span>登录后即可留言</span>
          <a
            className="btn primary"
            href="#/login"
            onClick={(e) => {
              e.preventDefault()
              sessionStorage.setItem('blog.redirect', window.location.hash.replace(/^#/, '/'))
              go('/login')
            }}
          >
            去登录
          </a>
        </div>
      )}

      {/* 留言列表：toCommentTree 组两级树 */}
      <ul className="comment-list">
        {loading ? (
          <li className="comment-empty">加载中…</li>
        ) : tree.length === 0 ? (
          <li className="comment-empty">还没有留言，来抢第一个沙发吧～</li>
        ) : (
          tree.map((m) => (
            <li className="comment-item" key={m.id}>
              <GuestbookAvatar src={m.author?.avatar} />
              <div style={{ flex: 1 }}>
                <div className="comment-meta">
                  <strong>{m.author?.nickname || '匿名用户'}</strong>
                  <span>{String(m.created_at || '').slice(0, 10)}</span>
                  {(isMine(m) || isAdmin) && (
                    <button type="button" style={opBtnStyle} onClick={() => remove(m.id)} disabled={submitting}>
                      删除
                    </button>
                  )}
                  {user && (
                    <button
                      type="button"
                      style={opBtnStyle}
                      onClick={() => {
                        setReplyTo(replyTo === m.id ? null : m.id)
                        setReplyText('')
                      }}
                    >
                      {replyTo === m.id ? '取消' : '回复'}
                    </button>
                  )}
                </div>
                <p>{m.content}</p>

                {/* 回复输入框：点了这条的「回复」才展开 */}
                {replyTo === m.id && user && (
                  <form className="comment-form" style={{ marginTop: 8 }} onSubmit={submit}>
                    <textarea
                      rows={2}
                      placeholder={`回复 ${m.author?.nickname || ''}…`}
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

                {/* 该顶级留言下的回复列表 */}
                {m.replies.length > 0 && (
                  <ul className="comment-list" style={{ marginTop: 12, paddingLeft: 20 }}>
                    {m.replies.map((r) => (
                      <li className="comment-item" key={r.id} style={{ padding: '8px 0' }}>
                        <GuestbookAvatar src={r.author?.avatar} />
                        <div style={{ flex: 1 }}>
                          <div className="comment-meta">
                            <strong>{r.author?.nickname || '匿名用户'}</strong>
                            <span>{String(r.created_at || '').slice(0, 10)}</span>
                            {(isMine(r) || isAdmin) && (
                              <button type="button" style={opBtnStyle} onClick={() => remove(r.id)} disabled={submitting}>
                                删除
                              </button>
                            )}
                          </div>
                          <p>
                            <em style={{ color: '#888' }}>回复 @{m.author?.nickname || ''}：</em>
                            {r.content}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </li>
          ))
        )}
      </ul>
    </div>
  )
}
