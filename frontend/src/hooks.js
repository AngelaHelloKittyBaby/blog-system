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

// 极简 hash 路由：#/ 首页、#/articles 文章、#/categories 分类、#/archive 归档、#/about 关于、#/write 创作、#/article/:id 详情、#/author/:id 作者
const PAGES = ['articles', 'categories', 'archive', 'about', 'write']

function parseHash(hash) {
  const parts = (hash || '').replace(/^#/, '').split('/').filter(Boolean)
  if (!parts.length) return { name: 'home' }
  if (parts[0] === 'article' && parts[1]) return { name: 'article', id: parts[1] }
  if (parts[0] === 'author' && parts[1]) return { name: 'author', id: parts[1] }
  if (PAGES.includes(parts[0])) return { name: parts[0] }
  return { name: 'home' }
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

const routeKey = (r) => (r.name === 'article' ? `article:${r.id}` : r.name === 'author' ? `author:${r.id}` : r.name)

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
