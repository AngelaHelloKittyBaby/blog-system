import { useCallback, useEffect, useRef, useState } from 'react'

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

// 浅色 / 深色主题，默认浅色以贴合粉色仙境风
export function useTheme() {
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'light')
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('theme', theme)
  }, [theme])
  const toggle = useCallback(() => setTheme((t) => (t === 'dark' ? 'light' : 'dark')), [])
  return [theme, toggle]
}

// 极简 hash 路由：#/ 首页、#/articles 文章、#/categories 分类、#/archive 归档、#/about 关于、#/write 创作、#/article/:id 详情
const PAGES = ['articles', 'categories', 'archive', 'about', 'write']

function parseHash(hash) {
  const parts = (hash || '').replace(/^#/, '').split('/').filter(Boolean)
  if (!parts.length) return { name: 'home' }
  if (parts[0] === 'article' && parts[1]) return { name: 'article', id: parts[1] }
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

const routeKey = (r) => (r.name === 'article' ? `article:${r.id}` : r.name)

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
