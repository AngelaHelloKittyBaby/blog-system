// 前端数据层：把后端 API 数据加载进内存缓存，并转成前端组件要的形状。
// ------------------------------------------------------------------
// 为什么不每个组件各自 fetch？
// 1. 多个页面/组件都要同一份数据（文章列表、分类、统计…），各自请求会重复打接口；
//    这里做模块级缓存，整个 SPA 生命周期内同一份数据只拉一次。
// 2. 用 pending 记录进行中的请求，并发调用（如列表+详情同时挂载）只会真正发一次。
// 3. 数据形状转换（adapter）集中在这里，组件拿到就能直接渲染。
// 注意：这是最简单的内存缓存，刷新页面就没了；不需要引入状态管理库。
// 文章发生变更时同步清理文章列表及依赖文章数据的缓存。

import { api } from './index'
import { getToken } from './client'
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
let articleCacheToken = null
let articlePending = null
let articlePendingToken = null
let articleGeneration = 0

function resetArticleCacheState() {
  articleGeneration++
  articleCache = null
  articleCacheToken = null
  articlePending = null
  articlePendingToken = null
}

function alignArticleCacheToken(token) {
  const cacheBelongsToAnotherToken = articleCache !== null && articleCacheToken !== token
  const pendingBelongsToAnotherToken = articlePending !== null && articlePendingToken !== token
  if (cacheBelongsToAnotherToken || pendingBelongsToAnotherToken) resetArticleCacheState()
}

// 加载全部已发布文章（一次拉够，size=50 覆盖当前数据量；后续数据多了再做真分页）
export function loadAllArticles() {
  const token = getToken()
  alignArticleCacheToken(token)
  if (articleCache) return Promise.resolve(articleCache)
  if (articlePending) return articlePending
  const requestGeneration = articleGeneration
  articlePendingToken = token
  articlePending = api
    .listArticles({ size: 50 })
    .then((res) => {
      const list = (res.items || []).map(adaptArticle)
      if (requestGeneration === articleGeneration && getToken() === token) {
        articleCache = list
        articleCacheToken = token
        articlePending = null
        articlePendingToken = null
      }
      return list
    })
    .catch((e) => {
      if (requestGeneration === articleGeneration && getToken() === token) {
        articlePending = null
        articlePendingToken = null
      }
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
  resetArticleCacheState()

  // 文章变更会影响统计、分类、标签和作者的文章数。
  loadCategories.clear()
  loadCategoryTuples.clear()
  loadTags.clear()
  loadTagCloud.clear()
  loadTagCount.clear()
  loadAuthors.clear()
  loadAuthorList.clear()
  loadStats.clear()
  loadSiteStats.clear()
}

// 点赞/取消后同步缓存里那篇文章的点赞状态，让列表页和详情页显示一致。
// 直接改缓存对象的字段（组件下次渲染能拿到新值），不重新发请求。
export function updateArticleLike(id, liked, count) {
  if (!articleCache || articleCacheToken !== getToken()) return
  const a = articleCache.find((x) => x.id === String(id))
  if (a) {
    a.likes = count
    a.likedByMe = liked
  }
}

// 收藏/取消后同步缓存里那篇文章的收藏状态，让列表页/详情页显示一致。
export function updateArticleSave(id, saved) {
  if (!articleCache || articleCacheToken !== getToken()) return
  const a = articleCache.find((x) => x.id === String(id))
  if (a) {
    a.savedByMe = saved
  }
}

// 加载当前登录用户的收藏列表。不做缓存：收藏会随时增减，每次进页面都拉最新。
export async function loadMySavedArticles(page = 1, size = 50) {
  const res = await api.listMySaved({ page, size })
  return (res.items || []).map(adaptArticle)
}

// 全文搜索：调 /api/articles?q=关键词，后端按 标题/摘要/正文/标签名 模糊匹配。
// 不做缓存：搜索词千变万化，每次都拉最新；转换复用 adaptArticle，结果直接喂 ArticleCard。
export async function searchArticles(q, page = 1, size = 20) {
  const res = await api.listArticles({ q, page, size })
  return {
    items: (res.items || []).map(adaptArticle),
    total: res.total || 0
  }
}

// ===================== 通用资源缓存（分类 / 标签 / 作者 / 统计）=====================
// cached 高阶函数统一"内存缓存 + 并发去重"，避免每个资源都写一遍样板代码。
function cached(fn) {
  let value = null
  let pending = null
  let generation = 0

  const load = () => {
    if (value !== null) return Promise.resolve(value)
    if (pending) return pending
    const requestGeneration = generation
    pending = fn()
      .then((v) => {
        if (requestGeneration === generation) {
          value = v
          pending = null
        }
        return v
      })
      .catch((e) => {
        if (requestGeneration === generation) pending = null
        throw e
      })
    return pending
  }

  load.clear = () => {
    generation++
    value = null
    pending = null
  }

  return load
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

// 2026-12-26 从第 13 天开始，之后按本地日历天递增
const RUNNING_DAYS_START = new Date(2026, 11, 26)
export function runningDays() {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const start = new Date(RUNNING_DAYS_START)
  start.setHours(0, 0, 0, 0)
  return 13 + Math.max(0, Math.floor((today - start) / 86400000))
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
