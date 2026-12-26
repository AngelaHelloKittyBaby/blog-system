import { useEffect, useState } from 'react'
import { PageHead, useAuth } from '../components'
import { api } from '../api'

// 表单控件统一样式
const labelStyle = { display: 'block', fontWeight: 600, margin: '14px 0 6px', color: '#444' }
const inputStyle = {
  width: '100%',
  padding: '10px 12px',
  border: '1px solid #ffd1dc',
  borderRadius: 10,
  fontSize: 14,
  boxSizing: 'border-box',
  outline: 'none'
}

// 资料编辑页：登录用户编辑自己的 昵称 / 头像 / 简介 / 邮箱 / 头衔 / 技术栈 / 关注方向。
// 流程：
//   1. 表单初始值来自 useAuth.user（/me 已带可编辑字段）
//   2. 选头像 → 先调 uploadAvatar 拿 URL 填进 avatar 字段（不立即保存）
//   3. 点保存 → 调 updateProfile 提交全部字段 → 成功后 refresh() 刷新 useAuth
export default function ProfileEdit() {
  const { user, refresh } = useAuth()
  const [form, setForm] = useState({
    nickname: '',
    avatar: '',
    bio: '',
    email: '',
    identity: '',
    techStack: '',
    focus: ''
  })
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  // 用当前登录用户信息初始化表单（数组字段转成逗号分隔文本方便编辑）
  useEffect(() => {
    if (!user) return
    setForm({
      nickname: user.nickname || '',
      avatar: user.avatar && user.avatar !== '/default-avatar.png' ? user.avatar : '/default-avatar.svg',
      bio: user.bio || '',
      email: user.email || '',
      identity: user.identity || '',
      techStack: Array.isArray(user.tech_stack) ? user.tech_stack.join(', ') : '',
      focus: Array.isArray(user.focus) ? user.focus.join(', ') : ''
    })
  }, [user])

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))

  // 选头像 → 上传 → 把返回的 URL 填进 avatar（仅前端状态，还没存库）
  const onPickAvatar = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setErr('')
    setMsg('')
    setUploading(true)
    try {
      const res = await api.uploadAvatar(file)
      set('avatar', res.url)
      setMsg('头像已上传，记得点「保存」才会生效')
    } catch (e) {
      setErr(e.message || '头像上传失败')
    } finally {
      setUploading(false)
      e.target.value = '' // 允许重复选同一个文件
    }
  }

  const save = async (e) => {
    e.preventDefault()
    // 前端先兜一层校验，和后端保持一致
    const nickname = form.nickname.trim()
    if (!nickname) {
      setErr('昵称不能为空')
      return
    }
    if (nickname.length > 64) {
      setErr('昵称不能超过 64 字')
      return
    }
    if (form.bio.length > 500) {
      setErr('个人简介不能超过 500 字')
      return
    }
    setSaving(true)
    setErr('')
    setMsg('')
    try {
      // 数组字段：逗号分隔文本 → 去空格 → 去空串
      const toArr = (s) => s.split(',').map((x) => x.trim()).filter(Boolean)
      await api.updateProfile({
        nickname,
        avatar: form.avatar,
        bio: form.bio,
        email: form.email,
        identity: form.identity,
        tech_stack: toArr(form.techStack),
        focus: toArr(form.focus)
      })
      setMsg('资料已保存')
      await refresh() // 刷新 useAuth.user，让 header 昵称/头像等同步
    } catch (e) {
      setErr(e.message || '保存失败')
    } finally {
      setSaving(false)
    }
  }

  if (!user) return null // 路由守卫保证已登录，这里兜底

  return (
    <div className="home-layout">
      <div className="home-main">
        <section className="section">
          <PageHead kicker="EDIT PROFILE" title="编辑资料" desc="修改你的公开信息，保存后立即生效。" />

          <form
            onSubmit={save}
            style={{ maxWidth: 560, background: '#fff', padding: 24, borderRadius: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.05)' }}
          >
            {err && <p style={{ color: '#e74c3c', margin: '0 0 12px' }}>{err}</p>}
            {msg && <p style={{ color: '#27ae60', margin: '0 0 12px' }}>{msg}</p>}

            {/* 头像：预览 + 上传 */}
            <label style={labelStyle}>头像</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <img
                src={form.avatar || '/default-avatar.svg'}
                alt="头像预览"
                style={{ width: 72, height: 72, borderRadius: '50%', objectFit: 'cover', border: '2px solid #ffd1dc' }}
                onError={(e) => { e.currentTarget.style.display = 'none' }}
              />
              <div>
                <input type="file" accept="image/png,image/jpeg,image/gif,image/webp" onChange={onPickAvatar} />
                <p style={{ fontSize: 12, color: '#999', margin: '6px 0 0' }}>支持 jpg / png / gif / webp，最大 2MB{uploading ? '，上传中…' : ''}</p>
              </div>
            </div>

            <label style={labelStyle}>昵称 *</label>
            <input style={inputStyle} value={form.nickname} maxLength={64} onChange={(e) => set('nickname', e.target.value)} />

            <label style={labelStyle}>展示头衔</label>
            <input style={inputStyle} value={form.identity} onChange={(e) => set('identity', e.target.value)} placeholder="如：全栈开发者 · 技术写作者" />

            <label style={labelStyle}>邮箱</label>
            <input style={inputStyle} value={form.email} onChange={(e) => set('email', e.target.value)} />

            <label style={labelStyle}>
              个人简介 <span style={{ fontWeight: 400, color: '#999' }}>{form.bio.length}/500</span>
            </label>
            <textarea
              style={{ ...inputStyle, resize: 'vertical', minHeight: 90 }}
              value={form.bio}
              maxLength={500}
              onChange={(e) => set('bio', e.target.value)}
            />

            <label style={labelStyle}>技术栈（逗号分隔）</label>
            <input style={inputStyle} value={form.techStack} onChange={(e) => set('techStack', e.target.value)} placeholder="Go, React, MySQL" />

            <label style={labelStyle}>关注方向（逗号分隔）</label>
            <input style={inputStyle} value={form.focus} onChange={(e) => set('focus', e.target.value)} placeholder="后端, 前端" />

            <div style={{ marginTop: 20 }}>
              <button className="btn primary" type="submit" disabled={saving}>
                {saving ? '保存中…' : '保存资料'}
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  )
}
