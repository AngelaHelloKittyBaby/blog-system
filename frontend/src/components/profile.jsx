import { useCallback, useEffect, useState } from 'react'
import { ProfileCtx, loadProfile, saveProfile, defaultProfileData, PROFILE_KEY } from '../hooks'
import { readJSON, writeJSON } from '../lib/storage'
import { loadSiteProfile } from '../api/store'

// ProfileProvider：用 Context 把个人资料共享给全站所有组件。
// 数据来源策略（从真到假的优先级）：
//   1. 后端 /api/profile 的真实资料作为「基底」（挂载时拉取）
//   2. 用户在 About 页的本地编辑覆盖在基底之上（存 localStorage，M4 会改为存后端）
//   3. 后端不可用时，退化为 localStorage 或 data.js 默认值，保证页面不空白
export function ProfileProvider({ children }) {
  // 初始值：localStorage 里的本地编辑，或 data.js 默认 profile（保证首屏不空白）
  const [profile, setProfile] = useState(loadProfile)

  // 挂载时拉取后端真实资料作为基底；不写 localStorage，避免把后端数据冻结在本地。
  useEffect(() => {
    let alive = true
    loadSiteProfile(defaultProfileData)
      .then((apiProfile) => {
        if (!alive) return
        // 用户在 About 页的本地编辑只覆盖「可编辑字段」；
        // id / stats / following / followers 是后端计算的服务端字段，永远以后端为准，
        // 避免 localStorage 里残留的旧假数据把真实数据覆盖掉
        const saved = readJSON(PROFILE_KEY, null)
        const serverOwned = {
          id: apiProfile.id,
          stats: apiProfile.stats,
          following: apiProfile.following,
          followers: apiProfile.followers
        }
        setProfile(saved ? { ...apiProfile, ...saved, ...serverOwned } : apiProfile)
      })
      .catch(() => {
        // 后端挂了：保持初始值（localStorage / 默认），静默不报错
      })
    return () => {
      alive = false
    }
  }, [])

  // 用户编辑（About 页）才持久化到 localStorage
  const update = useCallback((patch) => {
    setProfile((p) => {
      const next = typeof patch === 'function' ? patch(p) : { ...p, ...patch }
      saveProfile(next)
      return next
    })
  }, [])

  // 重置：清除本地编辑，重新拉后端真实资料
  const reset = useCallback(() => {
    writeJSON(PROFILE_KEY, null)
    loadSiteProfile(defaultProfileData)
      .then((p) => setProfile(p))
      .catch(() => setProfile(defaultProfileData))
  }, [])

  return <ProfileCtx.Provider value={[profile, update, reset]}>{children}</ProfileCtx.Provider>
}
