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
  // POST /api/articles （需 admin）{ title, content, category_slug, summary?, cover?, tags? } -> 新文章详情
  createArticle: (data) => request('/api/articles', { method: 'POST', body: data }),
  // GET /api/articles/manage （需 admin）-> 当前用户的全部文章（含草稿），按更新时间倒序
  listMyArticles: () => request('/api/articles/manage'),
  // PUT /api/articles/:id （需 admin，只能改自己的）-> 更新后的文章详情
  updateArticle: (id, data) => request(`/api/articles/${id}`, { method: 'PUT', body: data }),
  // DELETE /api/articles/:id （需 admin，只能删自己的）-> 软删除
  deleteArticle: (id) => request(`/api/articles/${id}`, { method: 'DELETE' }),

  // ---- 评论 ----
  // GET /api/articles/:id/comments -> 平铺评论列表（每条带 author + parent_id），前端自己组树
  listComments: (articleId) => request(`/api/articles/${articleId}/comments`),
  // POST /api/articles/:id/comments （需登录）{ content, parent_id? } -> 新评论
  createComment: (articleId, data) => request(`/api/articles/${articleId}/comments`, { method: 'POST', body: data }),
  // DELETE /api/comments/:id （需登录，本人或 admin）-> 软删顶级会连带删掉回复
  deleteComment: (commentId) => request(`/api/comments/${commentId}`, { method: 'DELETE' }),

  // ---- 留言（给某人留言，嵌在资料区；不再是独立全站板） ----
  // GET /api/messages?user_id=X -> 只查「给用户 X」的留言平铺列表（公开，含作者；最新在前）
  //   不传 user_id 则查全部（目前前端不再用全量，留给管理/调试）
  listMessages: (params = {}) => request(withQuery('/api/messages', params)),
  // POST /api/messages （需登录）{ content, target_user_id, parent_id? } -> 新留言 / 回复
  //   顶级留言必须带 target_user_id（给谁留言）；回复只带 parent_id，接收人由后端继承父留言
  createMessage: (data) => request('/api/messages', { method: 'POST', body: data }),
  // DELETE /api/messages/:id （需登录，本人或 admin）-> 软删顶级会连带删掉回复
  deleteMessage: (id) => request(`/api/messages/${id}`, { method: 'DELETE' }),

  // ---- 点赞 ----
  // POST /api/articles/:id/like （需登录）切换点赞 -> { liked, count }
  toggleLike: (articleId) => request(`/api/articles/${articleId}/like`, { method: 'POST' }),

  // ---- 收藏 ----
  // POST /api/articles/:id/save （需登录）切换收藏 -> { saved }
  toggleSave: (articleId) => request(`/api/articles/${articleId}/save`, { method: 'POST' }),
  // GET /api/articles/me/saved?page=&size= （需登录）-> 当前用户的收藏文章列表
  listMySaved: (params = {}) => request(withQuery('/api/articles/me/saved', params)),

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
  getStats: () => request('/api/stats'),

  // ---- 个人资料 ----
  // POST /api/upload/avatar （需登录，multipart 字段 avatar）-> { url }
  uploadAvatar: (file) => {
    const fd = new FormData()
    fd.append('avatar', file)
    return request('/api/upload/avatar', { method: 'POST', body: fd })
  },
  uploadCover: (file) => {
    const fd = new FormData()
    fd.append('cover', file)
    return request('/api/upload/cover', { method: 'POST', body: fd })
  },
  uploadMusic: (file) => {
    const fd = new FormData()
    fd.append('music', file)
    return request('/api/upload/music', { method: 'POST', body: fd })
  },
  // PUT /api/profile/me （需登录）部分更新资料 -> 更新后的 UserInfo
  updateProfile: (data) => request('/api/profile/me', { method: 'PUT', body: data }),

  // ---- 认证 ----
  // POST /api/auth/login  { username, password } -> { token, user }
  login: (data) => request('/api/auth/login', { method: 'POST', body: data }),
  // POST /api/auth/register { username, password, nickname?, email? } -> { token, user }
  register: (data) => request('/api/auth/register', { method: 'POST', body: data }),
  // POST /api/auth/logout -> revoke current token when the backend cache is available
  logout: () => request('/api/auth/logout', { method: 'POST' }),
  // GET /api/auth/me （需带 token，client 自动附加）-> 当前登录用户
  me: () => request('/api/auth/me')
}
