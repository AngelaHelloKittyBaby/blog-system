import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { profile as defaultProfile, messages as seedMessages } from './data'
import { readJSON, writeJSON } from './lib/storage'

// 可持久化的个人资料，编辑 About 页时存入 localStorage，全站组件共享同一份状态
const PROFILE_KEY = 'blog.profile'

function loadProfile() {
  const saved = readJSON(PROFILE_KEY, null)
  return saved ? { ...defaultProfile, ...saved } : defaultProfile
}

function saveProfile(p) {
  writeJSON(PROFILE_KEY, p)
}

const ProfileCtx = createContext(null)

// Provider 组件放在 components.jsx 里，hooks.js 只做非 JSX 逻辑
export { ProfileCtx, loadProfile, saveProfile, defaultProfile as defaultProfileData, PROFILE_KEY }

// 解析「当前页面该展示谁的资料」：登录用户优先，未登录回退站长资料。
// 背景：useProfile() 读的是 data.js 静态种子 + localStorage（站长资料），
// 而 useAuth().user 才是后端 /me 返回的实时登录用户。M9 资料编辑改的是后端数据，
// 只刷新 useAuth，不刷新 useProfile——所以侧边栏 / 首页 Hero 必须优先用登录用户，
// 否则改了头像/昵称后侧边栏还是旧的，和 Header 不一致。
// 实现：以站长资料为底（保留 socials / stats / following / followers 等站点字段），
// 再用登录用户的昵称 / 头像 / 简介 / 头衔覆盖，保证不丢展示字段。
export function resolveDisplayProfile(user, profile) {
  if (!user) return profile
  return {
    ...profile,
    name: user.nickname || user.username || profile.name,
    avatar: !user.avatar || user.avatar === '/default-avatar.png' ? '/default-avatar.svg' : user.avatar,
    bio: user.bio || '',
    role: user.identity || ''
  }
}

export function useProfile() {
  const ctx = useContext(ProfileCtx)
  // 正常情况下全站都在 ProfileProvider 内，ctx 有值。
  // 这里的兜底仅用于极端脱离 Provider 的场景，且不再写 localStorage——
  // 否则会把默认假 profile 写进全局 key，反过来污染 Provider 读到的真实数据
  if (!ctx) {
    const [p, setP] = useState(loadProfile)
    return [p, (patch) => setP((prev) => (typeof patch === 'function' ? patch(prev) : { ...prev, ...patch })), () => setP(defaultProfile)]
  }
  return ctx
}

// ---------- 通用：localStorage 持久化列表（留言板 / 文章评论共用） ----------
export function useStoredList(storageKey, initial = [], limit = 60) {
  const [items, setItems] = useState(() => readJSON(storageKey, initial))
  useEffect(() => {
    setItems(readJSON(storageKey, initial))
  }, [storageKey])

  const add = useCallback(
    (item) => {
      const next = [item, ...readJSON(storageKey, initial)].slice(0, limit)
      writeJSON(storageKey, next)
      setItems(next)
    },
    [storageKey]
  )

  return [items, add]
}

// ---------- 留言板：按作者存 localStorage，留言数量决定播放器飘出的音符数量 ----------
const GUESTBOOK_PREFIX = 'blog.guestbook.'

// 默认留言（首次进入作者页时的种子数据）
const SEED_MESSAGES = seedMessages.map(([name, text], i) => ({
  name,
  text,
  date: `2026-0${(i % 4) + 1}-${String(10 + i).padStart(2, '0')}`
}))

export function loadGuestbook(authorId) {
  return readJSON(GUESTBOOK_PREFIX + authorId, SEED_MESSAGES)
}

export function saveGuestbook(authorId, list) {
  writeJSON(GUESTBOOK_PREFIX + authorId, list)
}

// 当前路由上的作者 id；不在作者页时默认站长
export function currentAuthorId() {
  const parts = (window.location.hash || '').replace(/^#/, '').split('/').filter(Boolean)
  return parts[0] === 'author' && parts[1] ? parts[1] : 'angela'
}

export function useGuestbook(authorId) {
  const [messages, add] = useStoredList(GUESTBOOK_PREFIX + authorId, SEED_MESSAGES)
  const addMessage = useCallback(
    (msg) => {
      add(msg)
      window.dispatchEvent(new Event('guestbook:update'))
    },
    [add]
  )
  return [messages, addMessage]
}

// 元素进入视口时触发一次，用于滚动揭示动画
export function useReveal(options = {}) {
  const ref = useRef(null)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true)
      return
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true)
          io.unobserve(el)
        }
      },
      { threshold: 0.15, rootMargin: '0px 0px -8% 0px', ...options }
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return [ref, visible]
}

// 页面滚动进度 0~1，用于顶部进度条
export function useScrollProgress() {
  const [progress, setProgress] = useState(0)
  useEffect(() => {
    const update = () => {
      const el = document.documentElement
      const max = el.scrollHeight - el.clientHeight
      setProgress(max > 0 ? Math.min(1, el.scrollTop / max) : 0)
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [])
  return progress
}

// 实时滚动距离，用于视差效果
export function useScrollY() {
  const [y, setY] = useState(0)
  useEffect(() => {
    let raf = 0
    const update = () => {
      raf = 0
      setY(window.scrollY)
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [])
  return y
}

// 数字滚动动画：active 为 true 时从 0 递增到 end
export function useCountUp(end, active, duration = 1600) {
  const [value, setValue] = useState(0)
  useEffect(() => {
    if (!active) return
    let raf = 0
    let start = 0
    const tick = (now) => {
      if (!start) start = now
      const p = Math.min(1, (now - start) / duration)
      const eased = 1 - Math.pow(1 - p, 3)
      setValue(end * eased)
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [active, end, duration])
  return value
}

// 主题色板：整套 CSS 变量随 data-theme 切换，全站统一配色
export const COLOR_THEMES = [
  { id: 'pink', name: '淡粉色', swatch: '#ff8fbc' },
  { id: 'white', name: '纯白色', swatch: '#c9ccd3' },
  { id: 'black', name: '暗黑色', swatch: '#2b2b33' },
  { id: 'blue', name: '淡蓝色', swatch: '#5b9bf8' },
  { id: 'green', name: '薄荷绿', swatch: '#4fc08d' },
  { id: 'purple', name: '香芋紫', swatch: '#a78bfa' },
  { id: 'yellow', name: '奶油黄', swatch: '#f5b942' },
  { id: 'orange', name: '日落橙', swatch: '#ff8a5c' }
]

const THEME_IDS = COLOR_THEMES.map((t) => t.id)

export function useTheme() {
  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem('theme')
    if (saved === 'light') return 'pink'
    if (saved === 'dark') return 'black'
    return THEME_IDS.includes(saved) ? saved : 'pink'
  })
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('theme', theme)
  }, [theme])
  const change = useCallback((id) => setTheme(THEME_IDS.includes(id) ? id : 'pink'), [])
  return [theme, change]
}

// 极简 hash 路由：#/ 首页、#/categories 分类、#/archive 归档、#/about 关于、#/write 创作、#/manage 管理、#/article/:id 详情、#/author/:id 作者、#/login 登录、#/register 注册
// 注意：#/articles（文章列表）已并入归档，#/messages（独立留言板）已取消（留言改嵌在资料区），故都不在 PAGES 里——
// 若用户手敲旧链接 #/articles / #/messages，会落到 default → 首页，避免白屏。
const PAGES = ['categories', 'archive', 'about', 'write', 'manage', 'login', 'register', 'favorites', 'profile', 'search']

function parseHash(hash) {
  const raw = (hash || '').replace(/^#/, '')
  // 先把查询串拆出来：#/search?q=vue&page=2 → pathPart='search', queryPart='q=vue&page=2'
  // 不拆的话 split('/') 会把 'search?q=vue' 当成一整段，匹配不到 PAGES
  const qIndex = raw.indexOf('?')
  const pathPart = qIndex >= 0 ? raw.slice(0, qIndex) : raw
  const queryPart = qIndex >= 0 ? raw.slice(qIndex + 1) : ''
  const query = {}
  if (queryPart) {
    for (const [k, v] of new URLSearchParams(queryPart)) query[k] = v
  }
  const parts = pathPart.split('/').filter(Boolean)
  if (!parts.length) return { name: 'home', query }
  if (parts[0] === 'article' && parts[1]) return { name: 'article', id: parts[1], query }
  if (parts[0] === 'author' && parts[1]) return { name: 'author', id: parts[1], query }
  // #/write 新建，#/write/:id 编辑同一页——id 有值时 Write 进入编辑模式回填
  if (parts[0] === 'write') return { name: 'write', id: parts[1] || null, query }
  if (PAGES.includes(parts[0])) return { name: parts[0], query }
  return { name: 'home', query }
}

// 列表轮播：用于顶部 Banner 的「一言」
export function useRotating(list, interval = 4000) {
  const [index, setIndex] = useState(0)
  useEffect(() => {
    if (!list || list.length < 2) return
    const id = setInterval(() => setIndex((v) => (v + 1) % list.length), interval)
    return () => clearInterval(id)
  }, [list, interval])
  return list[index]
}

// write 也带 id：#/write（新建）↔ #/write/15（编辑）切换时 key 不同，组件重挂载，表单 state 干净
// search 带 q：换关键词时 key 变化，结果页重挂载重新拉取，状态干净
const routeKey = (r) =>
  r.name === 'article'
    ? `article:${r.id}`
    : r.name === 'author'
      ? `author:${r.id}`
      : r.name === 'write'
        ? `write:${r.id || 'new'}`
        : r.name === 'search'
          ? `search:${r.query?.q || ''}`
          : r.name

export function useHashRoute() {
  const [route, setRoute] = useState(() => parseHash(window.location.hash))
  const keyRef = useRef(routeKey(route))
  useEffect(() => {
    const onHash = () => {
      const next = parseHash(window.location.hash)
      const key = routeKey(next)
      // 仅在页面真正切换时回到顶部，避免破坏页面内锚点跳转
      if (key !== keyRef.current) {
        keyRef.current = key
        setRoute(next)
        window.scrollTo({ top: 0 })
      }
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  return route
}

export function go(path) {
  window.location.hash = path
}

// 平滑滚动到首页指定锚点
export function scrollToId(id) {
  const el = document.getElementById(id)
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
}
