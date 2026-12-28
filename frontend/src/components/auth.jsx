import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api } from '../api'
import { clearArticleCache } from '../api/store'

// token 存 localStorage 的 key，必须和 api/client.js 里 getToken() 读的 key 一致，
// 否则 client 自动附加的 Authorization 头会取不到刚写入的 token。
const TOKEN_KEY = 'blog.token'

const AuthCtx = createContext(null)

// 全站登录态的单一来源：用 Context 把「当前用户 + 登录/登出方法」广播给所有组件。
// 任何页面用 useAuth() 就能拿到 user / login / logout。
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  // 启动恢复会话期间为 true，避免「有 token 但 user 还没拉回来」时被路由守卫误判成未登录
  const [loading, setLoading] = useState(true)

  // 恢复会话：本地残留 token 就调 /me 拉当前用户。
  // 失败（token 过期/无效）时 client 已经清掉 token 并广播 auth:expired，这里只需把 user 置空。
  const restore = useCallback(async () => {
    const token = localStorage.getItem(TOKEN_KEY)
    if (!token) {
      setLoading(false)
      return
    }
    try {
      const me = await api.me()
      setUser(me)
    } catch {
      setUser(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    restore()
    // 任意受保护接口返回 40101 时，client 会广播这个事件 → 同步清空内存里的登录态
    const onExpired = () => {
      clearArticleCache()
      setUser(null)
    }
    window.addEventListener('auth:expired', onExpired)
    return () => window.removeEventListener('auth:expired', onExpired)
  }, [restore])

  // 登录成功：后端返回 { token, user }，把 token 落盘（client 会自动带上）、user 进状态
  const login = useCallback(async (data) => {
    const { token, user } = await api.login(data)
    localStorage.setItem(TOKEN_KEY, token)
    clearArticleCache()
    setUser(user)
    return user
  }, [])

  // 注册即登录：后端注册成功也直接返回 token，流程和 login 一样
  const register = useCallback(async (data) => {
    const { token, user } = await api.register(data)
    localStorage.setItem(TOKEN_KEY, token)
    clearArticleCache()
    setUser(user)
    return user
  }, [])

  // 登出：清 token + 清内存用户态。后续请求 client 不会再带 Authorization 头。
  const logout = useCallback(() => {
    const revoke = api.logout().catch(() => {})
    localStorage.removeItem(TOKEN_KEY)
    clearArticleCache()
    setUser(null)
    return revoke
  }, [])

  const value = {
    user,
    loading,
    login,
    register,
    logout,
    refresh: restore, // 重新拉 /me 刷新内存里的用户信息（资料编辑保存后用）
    // 便捷判断：是否管理员（M4 写文章等功能会用到）
    isAdmin: !!user && user.role === 'admin'
  }

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthCtx)
  if (!ctx) throw new Error('useAuth 必须在 <AuthProvider> 内部使用')
  return ctx
}
