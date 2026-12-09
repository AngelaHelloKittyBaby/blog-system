import { useCallback, useEffect, useState } from 'react'
import { ProfileCtx, loadProfile, saveProfile, defaultProfileData } from '../hooks'

// ProfileProvider：用 Context + localStorage 把个人资料共享给全站所有组件
export function ProfileProvider({ children }) {
  const [profile, setProfile] = useState(loadProfile)
  useEffect(() => saveProfile(profile), [profile])
  const update = useCallback(
    (patch) => setProfile((p) => (typeof patch === 'function' ? patch(p) : { ...p, ...patch })),
    []
  )
  const reset = useCallback(() => setProfile(defaultProfileData), [])
  return <ProfileCtx.Provider value={[profile, update, reset]}>{children}</ProfileCtx.Provider>
}
