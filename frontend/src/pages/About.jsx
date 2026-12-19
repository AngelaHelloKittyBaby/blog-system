import { useState } from 'react'
import { PageHead, Reveal, Sidebar } from '../components'
import { useProfile } from '../hooks'
import { useAsync } from '../api/hooks'
import { loadSiteStats } from '../api/store'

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

export default function About({ onOpen }) {
  const [profile, update] = useProfile()
  const [siteStats] = useAsync(loadSiteStats) // 关于页的统计数字也来自后端
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(profile)
  const [saved, setSaved] = useState(false)

  const techStack = profile.techStack || []
  const focus = profile.focus || []
  const location = detectLocation()

  const startEdit = () => {
    setDraft({
      ...profile,
      techText: techStack.join(', '),
      focusText: focus.join(', ')
    })
    setEditing(true)
    setSaved(false)
  }

  const cancelEdit = () => {
    setDraft(profile)
    setEditing(false)
  }

  const saveEdit = () => {
    const { techText, focusText, ...rest } = draft
    update({ ...rest, techStack: splitTags(techText), focus: splitTags(focusText) })
    setEditing(false)
    setSaved(true)
    setTimeout(() => setSaved(false), 2200)
  }

  const onField = (key, value) => setDraft((d) => ({ ...d, [key]: value }))

  const onAvatar = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => onField('avatar', String(reader.result))
    reader.readAsDataURL(file)
  }

  return (
    <div className="home-layout">
      <div className="home-main">
        <section className="section">
          <PageHead kicker="ABOUT" title="关于我" desc="很高兴认识你，这里是我的小天地。" />

          <Reveal className="about-card">
            <div className="about-head">
              <div className="about-avatar-wrap">
                <img className="avatar-lg" src={profile.avatar} alt={profile.name} />
                {editing && (
                  <label className="avatar-edit-btn" title="修改头像">
                    ✎
                    <input type="file" accept="image/*" hidden onChange={onAvatar} />
                  </label>
                )}
              </div>
              {!editing && (
                <>
                  <h3>{profile.name}</h3>
                  <p className="role">{profile.role}</p>
                  <p className="bio">{profile.bio}</p>
                </>
              )}
            </div>

            {editing ? (
              <div className="about-form">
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
                  </div>
                </div>
                <div className="about-tags">
                  <span className="about-tags-label">关注方向</span>
                  <div className="about-tag-list">
                    {focus.map((t) => (
                      <span key={t}>{t}</span>
                    ))}
                  </div>
                </div>
                <div className="about-meta">
                  <span>✉ {profile.email}</span>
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
                  <button className="btn primary" onClick={saveEdit}>
                    ✓ 保存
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
