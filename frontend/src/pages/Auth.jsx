import { useEffect, useState } from 'react'
import { useAuth } from '../components'
import { go } from '../hooks'

// 被路由守卫拦下时，目标页存在 sessionStorage 里，登录成功后跳回去
const REDIRECT_KEY = 'blog.redirect'

// 登录 / 注册共用一个表单组件，靠 mode 区分：'login' | 'register'
export default function Auth({ mode = 'login' }) {
  const isRegister = mode === 'register'
  const { user, login, register } = useAuth()

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [nickname, setNickname] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  // 已登录用户访问登录页：直接跳回目标页或首页，不展示表单
  useEffect(() => {
    if (user) {
      const target = sessionStorage.getItem(REDIRECT_KEY)
      sessionStorage.removeItem(REDIRECT_KEY)
      go(target || '/')
    }
  }, [user])

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      // 注册多传一个昵称（空串转 undefined，后端就会用用户名兜底）
      const data = isRegister
        ? { username, password, nickname: nickname || undefined }
        : { username, password }
      await (isRegister ? register(data) : login(data))
      // 成功后跳回被拦下的目标页，没有就回首页
      const target = sessionStorage.getItem(REDIRECT_KEY)
      sessionStorage.removeItem(REDIRECT_KEY)
      go(target || '/')
    } catch (e) {
      // ApiError 带后端 message（如「用户名或密码错误」），直接展示
      setError(e.message || '操作失败，请重试')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={submit}>
        <h2>{isRegister ? '注册账号' : '登录'}</h2>
        <p className="auth-sub">{isRegister ? '创建你的博客账号，开始记录与分享' : '欢迎回来，登录后继续创作'}</p>

        <label className="auth-field">
          <span>用户名</span>
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="请输入用户名"
            autoComplete="username"
            required
          />
        </label>

        {isRegister && (
          <label className="auth-field">
            <span>昵称（可选）</span>
            <input
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="不填则用用户名"
              autoComplete="nickname"
            />
          </label>
        )}

        <label className="auth-field">
          <span>密码</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="至少 6 位"
            autoComplete={isRegister ? 'new-password' : 'current-password'}
            required
            minLength={6}
          />
        </label>

        {error && <p className="auth-error">{error}</p>}

        <button className="btn primary auth-submit" type="submit" disabled={submitting}>
          {submitting ? '处理中…' : isRegister ? '注 册' : '登 录'}
        </button>

        <p className="auth-switch">
          {isRegister ? '已有账号？' : '还没有账号？'}
          <a href={isRegister ? '#/login' : '#/register'}>{isRegister ? '去登录' : '去注册'}</a>
        </p>
      </form>
    </div>
  )
}
