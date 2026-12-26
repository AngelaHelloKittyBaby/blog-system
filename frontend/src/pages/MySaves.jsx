import { useEffect, useState } from 'react'
import { ArticleCard, PageHead, SaveButton, useAuth } from '../components'
import { loadMySavedArticles } from '../api/store'

// 卡片下方「取消收藏」按钮的样式：小号描边药丸，不抢卡片视觉
const unsaveBtnStyle = {
  border: '1px solid #ffd1dc',
  background: '#fff',
  color: '#e74c3c',
  borderRadius: 999,
  padding: '4px 14px',
  cursor: 'pointer',
  fontSize: 13,
  marginTop: -6,
  marginBottom: 4
}

// 我的收藏页：列出当前登录用户收藏的文章。
// 路由守卫（main.jsx）保证未登录会跳登录；这里再兜一层 loading 判断，避免刷新瞬间误判。
// 取消收藏后直接把卡片从本地列表移除，不重新拉接口（store 缓存也已被 SaveButton 同步）。
export default function MySaves({ onOpen }) {
  const { user, loading } = useAuth()
  const [list, setList] = useState([])
  const [loadingList, setLoadingList] = useState(true)

  useEffect(() => {
    // 登录态未恢复或未登录时不发请求（未登录路由守卫会跳走）
    if (loading || !user) return
    let alive = true
    setLoadingList(true)
    loadMySavedArticles()
      .then((l) => {
        if (alive) {
          setList(l)
          setLoadingList(false)
        }
      })
      .catch(() => {
        if (alive) setLoadingList(false)
      })
    return () => {
      alive = false
    }
  }, [user, loading])

  // 取消收藏（saved=false）后从列表移除该项
  const handleSaveChange = (id, saved) => {
    if (!saved) setList((prev) => prev.filter((x) => x.id !== String(id)))
  }

  // 兜底：未登录时给个引导（正常不会到这，守卫已跳登录）
  if (!loading && !user) {
    return (
      <section className="section">
        <PageHead kicker="FAVORITES" title="我的收藏" desc="登录后查看你收藏的文章。" />
        <p className="empty">
          请先
          <a
            href="#/login"
            onClick={() => sessionStorage.setItem('blog.redirect', '/favorites')}
          >
            登录
          </a>
          后查看收藏。
        </p>
      </section>
    )
  }

  return (
    <div className="home-layout">
      <div className="home-main">
        <section className="section">
          <PageHead kicker="FAVORITES" title="我的收藏" desc="收藏的文章会出现在这里，方便稍后再读。" />

          <div className="list-label">
            <span>收藏夹</span>
            <i>{list.length} 篇文章</i>
          </div>

          {loadingList ? (
            <p className="empty">加载中…</p>
          ) : list.length ? (
            <div className="article-list">
              {list.map((a, i) => (
                <div key={a.id}>
                  <ArticleCard article={a} index={i} onOpen={onOpen} />
                  <div style={{ textAlign: 'center' }}>
                    <SaveButton
                      id={a.id}
                      saved={a.savedByMe}
                      label="收藏"
                      style={unsaveBtnStyle}
                      onChange={(saved) => handleSaveChange(a.id, saved)}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="empty">
              还没有收藏任何文章，去<a href="#/archive">归档</a>看看吧～
            </p>
          )}
        </section>
      </div>
    </div>
  )
}
