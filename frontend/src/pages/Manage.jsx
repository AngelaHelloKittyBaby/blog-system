import { useEffect, useState } from 'react'
import { PageHead, useAuth } from '../components'
import { api } from '../api'
import { clearArticleCache } from '../api/store'
import { go } from '../hooks'

// 「我的文章」管理页：列出当前 admin 的全部文章（含草稿），可编辑 / 删除。
// 数据直接来自 api.listMyArticles()（后端 ArticleListItem 形状），不走 adapter——
// 管理页需要 status / updated_at 这些字段，后端 DTO 已直接给齐。
export default function Manage() {
  const { isAdmin } = useAuth()
  const [list, setList] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState(null) // 正在删除的文章 id，防重复点击

  const load = () => {
    setLoading(true)
    api
      .listMyArticles()
      .then((data) => {
        setList(data || [])
        setError('')
      })
      .catch((e) => setError(e.message || '加载失败'))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
  }, [])

  const handleDelete = async (a) => {
    if (!window.confirm(`确定删除《${a.title}》吗？删除后前台不再可见。`)) return
    setBusyId(a.id)
    try {
      await api.deleteArticle(a.id)
      // 公开列表缓存也要清，否则首页还会显示已删的文章
      clearArticleCache()
      load()
    } catch (e) {
      setError(e.message || '删除失败')
    } finally {
      setBusyId(null)
    }
  }

  // 切换发布状态：草稿→发布（status=published），已发布→取消发布（status=draft）。
  // 注意：列表项 ArticleListItem 不含正文，而后端 update 要求 title/content/category 必填，
  // 所以先 getArticle 拉完整详情再提交。成功后清缓存 + 刷新列表。
  const handleToggleStatus = async (a, target) => {
    const action = target === 'published' ? '发布' : '取消发布'
    if (!window.confirm(`确定${action}《${a.title}》吗？`)) return
    setBusyId(a.id)
    try {
      const full = await api.getArticle(a.id)
      await api.updateArticle(a.id, {
        title: full.title,
        content: full.content,
        category_slug: full.category?.slug,
        summary: full.summary,
        cover: full.cover,
        tags: full.tags,
        status: target
      })
      clearArticleCache()
      load()
    } catch (e) {
      setError(e.message || `${action}失败`)
    } finally {
      setBusyId(null)
    }
  }

  // 路由守卫已拦非 admin，这里兜底：不是 admin 不渲染内容
  if (!isAdmin) return null

  return (
    <div className="home-layout">
      <div className="home-main" style={{ width: '100%' }}>
        <section className="section">
          <PageHead kicker="MANAGE" title="文章管理" desc="管理你的全部文章，包括尚未发布的草稿。" />

          <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>共 {list.length} 篇</span>
            <button className="csdn-btn csdn-btn-primary" onClick={() => go('/write')}>
              ✏️ 写新文章
            </button>
          </div>

          {error && <div className="csdn-notice" style={{ marginBottom: 12 }}>{error}</div>}

          {loading ? (
            <p>加载中…</p>
          ) : list.length === 0 ? (
            <p>还没有文章，点「写新文章」开始吧。</p>
          ) : (
            <table style={tableStyle}>
              <thead>
                <tr>
                  <th style={thStyle}>标题</th>
                  <th style={thStyle}>分类</th>
                  <th style={thStyle}>状态</th>
                  <th style={thStyle}>更新时间</th>
                  <th style={thStyle}>操作</th>
                </tr>
              </thead>
              <tbody>
                {list.map((a) => (
                  <tr key={a.id} style={{ borderBottom: '1px solid var(--border, #eee)' }}>
                    <td style={tdStyle}>
                      <a href={`#/article/${a.id}`}>{a.title}</a>
                    </td>
                    <td style={tdStyle}>{a.category?.name || '-'}</td>
                    <td style={tdStyle}>
                      <span
                        style={{
                          padding: '2px 8px',
                          borderRadius: 10,
                          fontSize: 12,
                          background: a.status === 'published' ? '#e8f5e9' : '#fff3e0',
                          color: a.status === 'published' ? '#2e7d32' : '#ef6c00'
                        }}
                      >
                        {a.status === 'published' ? '已发布' : '草稿'}
                      </span>
                    </td>
                    <td style={tdStyle}>{fmtDate(a.updated_at)}</td>
                    <td style={{ ...tdStyle, minWidth: 230 }}>
                      <div className="manage-actions">
                      <button className="csdn-btn csdn-btn-ghost" onClick={() => go(`/write/${a.id}`)}>
                        编辑
                      </button>
                      {a.status === 'draft' ? (
                        <button
                          className="csdn-btn"
                          style={{ color: '#2e7d32' }}
                          onClick={() => handleToggleStatus(a, 'published')}
                          disabled={busyId === a.id}
                        >
                          {busyId === a.id ? '…' : '发布'}
                        </button>
                      ) : (
                        <button
                          className="csdn-btn"
                          style={{ color: '#ef6c00' }}
                          onClick={() => handleToggleStatus(a, 'draft')}
                          disabled={busyId === a.id}
                        >
                          {busyId === a.id ? '…' : '取消发布'}
                        </button>
                      )}
                      <button
                        className="csdn-btn"
                        style={{ color: '#e74c3c' }}
                        onClick={() => handleDelete(a)}
                        disabled={busyId === a.id}
                      >
                        {busyId === a.id ? '删除中…' : '删除'}
                      </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </div>
  )
}

// 把后端的 ISO 时间字符串格式化成易读的「YYYY-MM-DD HH:mm」
function fmtDate(t) {
  if (!t) return '-'
  const d = new Date(t)
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

const tableStyle = { width: '100%', borderCollapse: 'collapse', marginTop: 8 }
const thStyle = { textAlign: 'left', padding: '10px 8px', borderBottom: '2px solid var(--border, #eee)' }
const tdStyle = { padding: '10px 8px' }
