import { useMemo, useState } from 'react'
import { PageHead, Reveal, Sidebar, Guestbook, useAuth } from '../components'
import { api } from '../api'
import { useAsync } from '../api/hooks'
import { loadAllArticles, loadSiteStats } from '../api/store'

// 逗号 / 顿号 / 空格分隔的输入转成标签数组
const splitTags = (s) =>
  String(s || '')
    .split(/[,，、\s]+/)
    .map((t) => t.trim())
    .filter(Boolean)

// 地区自动定位：取浏览器时区推导，不提供手动编辑入口
const TZ_CITY = {
  'Asia/Shanghai': '中国 · 上海',
  'Asia/Chongqing': '中国 · 重庆',
  'Asia/Urumqi': '中国 · 乌鲁木齐',
  'Asia/Harbin': '中国 · 哈尔滨',
  'Asia/Hong_Kong': '中国 · 香港',
  'Asia/Macau': '中国 · 澳门',
  'Asia/Taipei': '中国 · 台北',
  'Asia/Tokyo': '日本 · 东京',
  'Asia/Seoul': '韩国 · 首尔',
  'Asia/Singapore': '新加坡',
  'America/New_York': '美国 · 纽约',
  'America/Chicago': '美国 · 芝加哥',
  'America/Denver': '美国 · 丹佛',
  'America/Los_Angeles': '美国 · 洛杉矶',
  'Europe/London': '英国 · 伦敦',
  'Europe/Paris': '法国 · 巴黎',
  'Europe/Berlin': '德国 · 柏林',
  'Europe/Moscow': '俄罗斯 · 莫斯科',
  'Australia/Sydney': '澳大利亚 · 悉尼'
}

function detectLocation() {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''
    if (TZ_CITY[tz]) return TZ_CITY[tz]
    const city = (tz.split('/').pop() || '').replace(/_/g, ' ')
    return city || '未知地区'
  } catch {
    return '未知地区'
  }
}

// 关于我页面（三栏 with-rail）：
//   左栏  = 给我留言板（后端 /api/messages?user_id=我，接收人 = 当前登录用户）
//   中栏  = 个人资料卡（可编辑） + 站点统计 + 我的文章 + 联系我
//   右栏  = Sidebar
// 说明：留言板不再是独立页面，「我的文章」也从原文章列表挪到这里渲染。
export default function About({ onOpen }) {
  const { user, refresh } = useAuth() // 当前登录用户：留言接收人 + 「我的文章」的作者过滤依据
  const profile = {
    name: user?.nickname || user?.username || '',
    avatar: !user?.avatar || user.avatar === '/default-avatar.png' ? '/default-avatar.svg' : user.avatar,
    role: user?.identity || '',
    bio: user?.bio || '',
    email: user?.email || '',
    techStack: user?.tech_stack || [],
    focus: user?.focus || []
  }
  const [siteStats] = useAsync(loadSiteStats) // 关于页的统计数字来自后端
  const [articles] = useAsync(loadAllArticles) // 全部文章，用于筛出「我的文章」
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(profile)
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)
  const [editError, setEditError] = useState('')

  const techStack = profile.techStack || []
  const focus = profile.focus || []
  const location = detectLocation()

  // 我的文章：只取作者是当前登录用户的。
  // 注意 adapter 把 a.author 转成了字符串，而 user.id 是数字 → 必须统一成 String 比较，
  // 否则永远匹配不到（侧边栏统计之前就栽过这个坑）。
  const myArticles = useMemo(
    () =>
      (articles || [])
        .filter((a) => a.author === String(user?.id))
        .sort((a, b) => (a.date < b.date ? 1 : -1)),
    [articles, user?.id]
  )

  const startEdit = () => {
    setDraft({
      ...profile,
      techText: techStack.join(', '),
      focusText: focus.join(', ')
    })
    setEditing(true)
    setSaved(false)
    setEditError('')
  }

  const cancelEdit = () => {
    setDraft(profile)
    setEditing(false)
  }

  const saveEdit = async () => {
    const { techText, focusText, ...rest } = draft
    setSaving(true)
    setEditError('')
    try {
      await api.updateProfile({
        nickname: rest.name,
        avatar: rest.avatar,
        identity: rest.role,
        bio: rest.bio,
        email: rest.email,
        tech_stack: splitTags(techText),
        focus: splitTags(focusText)
      })
      await refresh()
      setEditing(false)
      setSaved(true)
      setTimeout(() => setSaved(false), 2200)
    } catch (error) {
      setEditError(error.message || '保存失败，请重试')
    } finally {
      setSaving(false)
    }
  }

  const onField = (key, value) => setDraft((d) => ({ ...d, [key]: value }))

  const onAvatar = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    api.uploadAvatar(file)
      .then((result) => onField('avatar', result.url))
      .catch((error) => setEditError(error.message || '头像上传失败'))
      .finally(() => { e.target.value = '' })
  }

  // 未登录时 App 的路由守卫会跳去登录；这里先占位，避免资料卡一闪而过
  if (!user) {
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

  return (
    <div className="home-layout with-rail">
      {/* 左栏：给我留言板 —— 留言只出现在「我的」资料区，接收人就是当前登录用户 */}
      <div className="rail-col">
        <Guestbook targetUserId={user.id} targetName={user.nickname || profile.name} />
      </div>

      <div className="home-main">
        <section className="section">
          <PageHead kicker="ABOUT" title="关于我" desc="很高兴认识你，这里是我的小天地。" />

          <Reveal className="about-card">
            <div className="about-head">
              <div className="about-avatar-wrap">
                <img className="avatar-lg" src={profile.avatar} alt={profile.name} onError={(e) => { e.currentTarget.src = '/default-avatar.svg' }} />
                {editing && (
                  <label className="avatar-edit-btn" title="修改头像">
                    ✎
                    <input type="file" accept="image/*" hidden onChange={onAvatar} />
                  </label>
                )}
              </div>
              {!editing && (
                <>
                  <h3>{profile.name || '未设置昵称'}</h3>
                  <p className="role">{profile.role || '尚未填写身份'}</p>
                  <p className="bio">{profile.bio || '还没有个人简介，编辑资料来介绍自己。'}</p>
                </>
              )}
            </div>

            {editing ? (
              <div className="about-form">
                {editError && <p className="about-edit-error">{editError}</p>}
                <div className="about-field">
                  <label>用户名</label>
                  <input
                    value={draft.name || ''}
                    placeholder="你的昵称"
                    onChange={(e) => onField('name', e.target.value)}
                  />
                </div>
                <div className="about-field">
                  <label>身份 / 职业</label>
                  <input
                    value={draft.role || ''}
                    placeholder="例如：全栈开发者 · 技术写作者"
                    onChange={(e) => onField('role', e.target.value)}
                  />
                </div>
                <div className="about-field">
                  <label>邮箱</label>
                  <input
                    type="email"
                    value={draft.email || ''}
                    placeholder="you@example.com"
                    onChange={(e) => onField('email', e.target.value)}
                  />
                </div>
                <div className="about-field">
                  <label>技术栈（逗号分隔）</label>
                  <input
                    value={draft.techText || ''}
                    placeholder="Go, React, MySQL..."
                    onChange={(e) => onField('techText', e.target.value)}
                  />
                </div>
                <div className="about-field full">
                  <label>关注方向（逗号分隔）</label>
                  <input
                    value={draft.focusText || ''}
                    placeholder="分布式架构, 性能优化, AI 应用..."
                    onChange={(e) => onField('focusText', e.target.value)}
                  />
                </div>
                <div className="about-field full">
                  <label>个人简介</label>
                  <textarea
                    rows={3}
                    value={draft.bio || ''}
                    placeholder="介绍一下自己吧..."
                    onChange={(e) => onField('bio', e.target.value)}
                  />
                </div>
              </div>
            ) : (
              <>
                <div className="about-tags">
                  <span className="about-tags-label">技术栈</span>
                  <div className="about-tag-list">
                    {techStack.map((t) => (
                      <span key={t}>{t}</span>
                    ))}
                    {!techStack.length && <span className="about-empty-value">未添加</span>}
                  </div>
                </div>
                <div className="about-tags">
                  <span className="about-tags-label">关注方向</span>
                  <div className="about-tag-list">
                    {focus.map((t) => (
                      <span key={t}>{t}</span>
                    ))}
                    {!focus.length && <span className="about-empty-value">未添加</span>}
                  </div>
                </div>
                <div className="about-meta">
                  <span>✉ {profile.email || '未填写邮箱'}</span>
                  <span>📍 {location}</span>
                </div>
              </>
            )}

            <div className="about-edit-bar">
              {!editing ? (
                <button className="btn primary" onClick={startEdit}>
                  ✎ 编辑个人信息
                </button>
              ) : (
                <>
                  <button className="btn primary" onClick={saveEdit} disabled={saving}>
                    {saving ? '保存中…' : '✓ 保存'}
                  </button>
                  <button className="btn ghost about-cancel" onClick={cancelEdit}>
                    取消
                  </button>
                  <button className="btn ghost about-reset" onClick={() => setDraft(profile)}>
                    重置
                  </button>
                </>
              )}
              {saved && <span className="saved-hint">已保存 ✨</span>}
            </div>
          </Reveal>

          <div className="about-stats">
            {(siteStats || []).map(([label, value]) => (
              <Reveal className="about-stat" key={label}>
                <strong>{value.toLocaleString()}</strong>
                <span>{label}</span>
              </Reveal>
            ))}
          </div>

          {/* 我的文章：渲染到关于我模块，列表样式复用作者页 .author-article-item */}
          <div className="list-label">
            <span>我的文章</span>
            <i>{myArticles.length} 篇</i>
          </div>

          <div className="article-list">
            {myArticles.map((a, i) => (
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

          {myArticles.length === 0 && (
            <div className="archive-empty">
              <p>还没有发布文章，去「创作」写第一篇吧～</p>
            </div>
          )}

          <Reveal className="widget about-widget">
            <p className="widget-title">联系我</p>
            <ul className="contact-list">
              <li>
                <span>邮箱</span>
                <i>{profile.email}</i>
              </li>
              <li>
                <span>所在地</span>
                <i>{location}（自动定位）</i>
              </li>
              <li>
                <span>状态</span>
                <i>正在认真写代码 · 欢迎交流</i>
              </li>
            </ul>
          </Reveal>
        </section>
      </div>

      <Sidebar onOpen={onOpen} />
    </div>
  )
}
