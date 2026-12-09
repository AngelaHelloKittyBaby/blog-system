// 统一的 localStorage 读写封装：失败时静默降级，避免隐私模式 / 配额问题影响页面
export function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    if (raw != null) return JSON.parse(raw)
  } catch {}
  return fallback
}

export function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {}
}
