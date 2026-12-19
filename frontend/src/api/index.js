// API 端点清单：一个函数对应一个后端接口，只负责"发请求拿原始 data"
// 不在这里做数据形状转换，转换统一放到 adapter.js，职责单一好维护。
import { request } from './client'

function withQuery(path, params = {}) {
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') qs.set(k, String(v))
  }
  const q = qs.toString()
  return q ? `${path}?${q}` : path
}

export const api = {
  // ---- 文章 ----
  // GET /api/articles?page=&size=&category=&author=
  listArticles: (params = {}) => request(withQuery('/api/articles', params)),
  // GET /api/articles/:id
  getArticle: (id) => request(`/api/articles/${id}`),

  // ---- 分类 ----
  listCategories: () => request('/api/categories'),

  // ---- 标签 ----
  listTags: () => request('/api/tags'),

  // ---- 作者 ----
  listAuthors: () => request('/api/authors'),
  getAuthor: (id) => request(`/api/authors/${id}`),
  listAuthorArticles: (id) => request(`/api/authors/${id}/articles`),

  // ---- 站点 / 站长 ----
  getProfile: () => request('/api/profile'),
  getStats: () => request('/api/stats')
}
