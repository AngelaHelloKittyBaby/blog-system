// 前端数据层：把后端 API 数据加载进内存缓存，并转成前端组件要的形状。
// ------------------------------------------------------------------
// 为什么不每个组件各自 fetch？
// 1. 多个页面/组件都要同一份数据（文章列表、分类、统计…），各自请求会重复打接口；
//    这里做模块级缓存，整个 SPA 生命周期内同一份数据只拉一次。
// 2. 用 pending 记录进行中的请求，并发调用（如列表+详情同时挂载）只会真正发一次。
// 3. 数据形状转换（adapter）集中在这里，组件拿到就能直接渲染。
// 注意：这是最简单的内存缓存，刷新页面就没了；不需要引入状态管理库。
// 后续要做失效/更新（比如发新文章后刷新），再在这里扩展 clear*Cache。

import { api } from './index'
import {
  adaptArticle,
  adaptProfile,
  toArchives as adaptArchives,
  toAuthorList,
  toCategoryTuples,
  toSiteStats,
  toTagCloud
} from './adapter'

// ===================== 文章 =====================
let articleCache = null // 已加载的全部文章（data.js 形状），null 表示还没加载过
let articlePending = null

// 加载全部已发布文章（一次拉够，size=50 覆盖当前数据量；后续数据多了再做真分页）
export function loadAllArticles() {
  if (articleCache) return Promise.resolve(articleCache)
  if (articlePending) return articlePending
  articlePending = api
    .listArticles({ size: 50 })
    .then((res) => {
      const list = (res.items || []).map(adaptArticle)
      articleCache = list
      articlePending = null
      return list
    })
    .catch((e) => {
      articlePending = null
      throw e
    })
  return articlePending
}

// 加载单篇文章详情（含正文 content）
// 列表项不含正文，所以一定再请求详情接口拿 content
export async function loadArticle(id) {
  const all = await loadAllArticles()
  const found = all.find((a) => a.id === String(id))
  const raw = await api.getArticle(id) // 拿正文
  const adapted = adaptArticle(raw)
  // 合并：缓存里的元信息 + 详情里的正文
  return found ? { ...found, ...adapted } : adapted
}

// 手动清文章缓存（M4 发文/改文后调用，让列表重新拉取最新数据）
export function clearArticleCache() {
  articleCache = null
  articlePending = null
}

// ===================== 通用资源缓存（分类 / 标签 / 作者 / 统计）=====================
// cached 高阶函数统一"内存缓存 + 并发去重"，避免每个资源都写一遍样板代码。
function cached(fn) {
  let value = null
  let pending = null
  return () => {
    if (value !== null) return Promise.resolve(value)
    if (pending) return pending
    pending = fn()
      .then((v) => {
        value = v
        pending = null
        return v
      })
      .catch((e) => {
        pending = null
        throw e
      })
    return pending
  }
}

// ---- 分类 ----
export const loadCategories = cached(() => api.listCategories())
export const loadCategoryTuples = cached(async () => toCategoryTuples(await loadCategories()))

// ---- 标签 ----
export const loadTags = cached(() => api.listTags())
export const loadTagCloud = cached(async () => toTagCloud(await loadTags()))
export const loadTagCount = cached(async () => (await loadTags()).length)

// ---- 作者 ----
export const loadAuthors = cached(() => api.listAuthors())
export const loadAuthorList = cached(async () => toAuthorList(await loadAuthors()))
// 按 id 取单个作者（communityAuthors 形状）
export async function loadAuthor(id) {
  const list = await loadAuthorList()
  return list.find((a) => a.id === String(id)) || null
}

// ---- 归档：从真实文章动态聚合（不再用 data.js 写死的假归档）----
export async function loadArchives() {
  return adaptArchives(await loadAllArticles())
}

// ---- 站点统计 ----
export const loadStats = cached(() => api.getStats())

// 建站日期：运行天数 = 今天 - 建站日期，是真实经过的天数（不是写死的假数字）
const SITE_LAUNCH = new Date('2025-01-01T00:00:00')
export function runningDays() {
  return Math.max(0, Math.floor((Date.now() - SITE_LAUNCH.getTime()) / 86400000))
}

// 拼出前端 siteStats 的 [[label, value]]：并行拿统计 + 标签数
export const loadSiteStats = cached(async () => {
  const [stats, tagCount] = await Promise.all([loadStats(), loadTagCount()])
  return toSiteStats(stats, tagCount, runningDays())
})

// ---- 站长资料（供 ProfileProvider 拉取真实数据用）----
// fallback 是 data.js 默认 profile，用来补 socials/location 等后端不返回的前端装饰字段
export async function loadSiteProfile(fallback) {
  const raw = await api.getProfile()
  return adaptProfile(raw, fallback)
}
