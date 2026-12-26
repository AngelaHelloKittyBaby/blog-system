import { useEffect, useState } from 'react'
import { ArticleCard, PageHead } from '../components'
import { searchArticles } from '../api/store'
import { go } from '../hooks'

// 全站搜索结果页：从 URL 的 ?q= 取关键词，调后端全文搜索（标题/摘要/正文/标签名模糊匹配）。
// 入口是 Header 的搜索框（回车跳 #/search?q=...）；本页也放一个输入框方便就地改词。
// routeKey 已把 q 纳入 key，换词会重挂载，所以这里在挂载/关键词变化时拉一次即可。
export default function Search({ route, onOpen }) {
  const q = route?.query?.q || ''
  const [kw, setKw] = useState(q) // 页内输入框的值，随 URL 同步
  const [data, setData] = useState({ items: [], total: 0 })
  const [loading, setLoading] = useState(false)
  const [err, setErr] = useState('')

  // 关键词变化（含首次挂载）时拉取结果；URL 改了也把输入框同步过去
  useEffect(() => {
    setKw(q)
    if (!q) {
      setData({ items: [], total: 0 })
      return
    }
    let alive = true
    setLoading(true)
    setErr('')
    searchArticles(q)
      .then((res) => {
        if (alive) setData(res)
      })
      .catch((e) => {
        if (alive) setErr(e.message || '搜索失败')
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [q])

  // 页内提交：更新 URL → 触发重挂载重新搜索
  const submit = (e) => {
    e.preventDefault()
    const v = kw.trim()
    if (!v) return
    go(`/search?q=${encodeURIComponent(v)}`)
  }

  return (
    <div className="home-layout">
      <div className="home-main">
        <section className="section">
          <PageHead
            kicker="SEARCH"
            title="搜索结果"
            desc={q ? `关键词「${q}」` : '输入关键词，搜索标题、摘要、正文和标签。'}
          />

          <form onSubmit={submit} style={{ marginBottom: 16, display: 'flex', gap: 8 }}>
            <input
              value={kw}
              onChange={(e) => setKw(e.target.value)}
              placeholder="搜索文章…"
              style={{
                flex: 1,
                padding: '10px 14px',
                borderRadius: 999,
                border: '1px solid #ffd1dc',
                outline: 'none',
                fontSize: 14
              }}
            />
            <button className="btn primary" type="submit">
              搜索
            </button>
          </form>

          {q && !loading && !err && (
            <div className="list-label">
              <span>关于「{q}」</span>
              <i>找到 {data.total} 篇文章</i>
            </div>
          )}

          {!q && <p className="empty">请在上方输入关键词开始搜索</p>}
          {q && loading && <p className="empty">搜索中…</p>}
          {q && err && (
            <p className="empty" style={{ color: '#e74c3c' }}>
              {err}
            </p>
          )}
          {q && !loading && !err && data.items.length > 0 && (
            <div className="article-list">
              {data.items.map((a, i) => (
                <ArticleCard article={a} index={i} key={a.id} onOpen={onOpen} />
              ))}
            </div>
          )}
          {q && !loading && !err && data.items.length === 0 && (
            <p className="empty">没有找到包含「{q}」的文章，换个关键词试试？</p>
          )}
        </section>
      </div>
    </div>
  )
}
