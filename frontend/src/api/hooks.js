// 通用异步数据加载 hook
// ------------------------------------------------------------------
// 把页面里反复出现的 "useState + useEffect + alive 标志 + loading/data/error"
// 三件套封装成一个 hook。组件里直接：
//   const [articles, loading] = useAsync(loadAllArticles)
//   const [author, loading] = useAsync(() => loadAuthor(id), [id])
// 加载器（如 loadAllArticles）自带内存缓存，所以这里重复调用不会真的重复打接口。

import { useEffect, useState } from 'react'

export function useAsync(fn, deps = []) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    let alive = true
    setLoading(true)
    Promise.resolve(fn())
      .then((d) => {
        if (alive) {
          setData(d)
          setError(null)
        }
      })
      .catch((e) => {
        if (alive) setError(e)
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
    // fn 通常是模块级稳定函数；deps 由调用方控制何时重新加载
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  return [data, loading, error]
}
