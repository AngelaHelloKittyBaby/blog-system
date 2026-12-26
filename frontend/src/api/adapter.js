// 数据适配层：把后端 API 返回的"原始形状"转成前端 data.js 里约定的"渲染形状"
// ------------------------------------------------------------------
// 为什么需要这一层？
// 后端字段是按数据库/接口规范设计的（author 是对象、category 是对象、
// content 是 JSON 字符串、published_at 是 ISO 时间、reading_minutes...），
// 而前端已有的组件（ArticleCard / ArticleDetail / Sidebar）是按 data.js
// 的扁平形状写的（author 是字符串、category 是名字、date 是 'YYYY-MM-DD'...）。
// 如果直接改组件，11 个文件都要动，风险大；在这里统一转换，组件一行不用改。
// 后续前端全部迁完、不再依赖 data.js 时，可以再逐步去掉这层，让组件直接吃 API 形状。

// 后端正文存的是 JSON 字符串（如 '[{"t":"p","v":"..."}]'），前端渲染需要数组
function parseContent(raw) {
  if (!raw) return []
  if (Array.isArray(raw)) return raw
  try {
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed)) return parsed
  } catch {
    // Articles created by the current editor store Markdown directly.
  }

  const lines = String(raw).replace(/\r\n?/g, '\n').split('\n')
  const blocks = []
  let paragraph = []
  let list = []
  let code = []
  let codeLang = ''
  let inCode = false
  const flushParagraph = () => {
    if (paragraph.length) blocks.push({ t: 'p', v: paragraph.join(' ') })
    paragraph = []
  }
  const flushList = () => {
    if (list.length) blocks.push({ t: 'ul', items: list })
    list = []
  }

  for (const line of lines) {
    const text = line.trim()
    if (inCode) {
      if (text.startsWith('```')) {
        blocks.push({ t: 'code', lang: codeLang, v: code.join('\n') })
        code = []
        inCode = false
      } else {
        code.push(line)
      }
      continue
    }
    if (text.startsWith('```')) {
      flushParagraph()
      flushList()
      codeLang = text.slice(3).trim()
      inCode = true
      continue
    }
    if (!text) {
      flushParagraph()
      flushList()
      continue
    }

    const heading = text.match(/^(#{1,3})\s+(.+)$/)
    const quote = text.match(/^>\s?(.*)$/)
    const item = text.match(/^[-*+]\s+(.+)$/) || text.match(/^\d+[.)]\s+(.+)$/)
    if (heading || quote || item) {
      flushParagraph()
      if (!item) flushList()
      if (heading) blocks.push({ t: `h${heading[1].length}`, v: heading[2] })
      else if (quote) blocks.push({ t: 'quote', v: quote[1] })
      else list.push(item[1])
      continue
    }
    flushList()
    paragraph.push(text)
  }
  flushParagraph()
  flushList()
  if (inCode) blocks.push({ t: 'code', lang: codeLang, v: code.join('\n') })
  return blocks
}

// 后端给的是 ISO 时间 '2026-05-18T00:00:00Z'，前端卡片只显示日期部分
function fmtDate(s) {
  if (!s) return ''
  return String(s).slice(0, 10)
}

/**
 * 把一篇 API 文章转成 data.js 形状的文章
 * 额外挂一个 authorObj（完整作者信息），供详情页作者栏直接使用，
 * 避免再去查 data.js 的 communityAuthors（那里 id 是字符串用户名，对不上数字 id）
 */
export function adaptArticle(a) {
  return {
    id: String(a.id),
    author: a.author ? String(a.author.id) : '', // 作为作者匹配键，与 communityAuthors 的 id 对齐
    title: a.title || '',
    summary: a.summary || '',
    category: a.category?.name || '', // 卡片上显示的分类名
    slug: a.category?.slug || a.slug || '', // 用于分类筛选匹配 + 卡片标签的 CSS class
    date: fmtDate(a.published_at),
    reading: a.reading_minutes || 0,
    views: a.views || 0,
    likes: a.likes || 0,
    likedByMe: Boolean(a.liked_by_me), // 当前登录用户是否点赞（未登录恒 false）
    savedByMe: Boolean(a.saved_by_me), // 当前登录用户是否收藏（未登录恒 false）
    tags: Array.isArray(a.tags) ? a.tags : [],
    pinned: Boolean(a.pinned),
    cover: a.cover || '',
    // 列表接口不返回 content，这里保持 undefined；详情接口返回 JSON 字符串，转成数组
    content: a.content !== undefined ? parseContent(a.content) : undefined,
    // 附加的完整作者信息（data.js 里的文章没有这个字段，属于增强）
    authorObj: a.author
      ? {
          id: String(a.author.id),
          name: a.author.nickname || '',
          avatar: a.author.avatar || '',
          role: a.author.identity || ''
        }
      : null
  }
}

/** 把 API 作者列表转成 data.js 的 communityAuthors 形状 */
export function adaptAuthor(u) {
  return {
    id: String(u.id),
    name: u.nickname || '',
    avatar: u.avatar || '',
    role: u.identity || '',
    bio: u.bio || '',
    following: u.following || 0,
    followers: u.followers || 0
  }
}

/**
 * 分类：API [{name, slug}] → 前端 [name, slug] 元组数组，并在最前面补一个「全部文章 / all」。
 * 前端 data.js 的 categories 就是这个形状，归档页/分类页直接 map 用。
 */
export function toCategoryTuples(cats) {
  const list = Array.isArray(cats) ? cats : []
  return [['全部文章', 'all'], ...list.map((c) => [c.name, c.slug])]
}

/**
 * 标签云：API [{name, article_count}] → 前端 [[name, count]]，按文章数倒序。
 * data.js 的 tagCloud 就是这个形状。
 */
export function toTagCloud(tags) {
  const list = Array.isArray(tags) ? tags : []
  return [...list]
    .sort((a, b) => (b.article_count || 0) - (a.article_count || 0))
    .map((t) => [t.name, t.article_count || 0])
}

/**
 * 站点统计：拼成前端 siteStats 的 [[label, value]] 形状。
 * 后端 /api/stats 只给 articles/views/likes；标签数来自 /api/tags 的长度；
 * 运行天数是前端按建站日期算出来的真实经过天数（不是写死的假数字）。
 */
export function toSiteStats(stats, tagCount, runningDays) {
  const s = stats || {}
  return [
    ['访问量', s.views || 0],
    ['文章数', s.articles || 0],
    ['标签数', tagCount || 0],
    ['运行天数', runningDays || 0]
  ]
}

/**
 * 归档：从真实文章列表里按「年-月」分组，生成 [[label, count]]。
 * data.js 的 archives 是写死的假数据，这里用真实文章动态算，结果跟数据库一致。
 */
export function toArchives(articles) {
  const map = new Map()
  for (const a of articles || []) {
    const ym = String(a.date || '').slice(0, 7) // '2026-05'
    if (!ym) continue
    const [y, m] = ym.split('-')
    const label = `${y} 年 ${Number(m)} 月` // 去掉月份前导零
    map.set(ym, { label, count: (map.get(ym)?.count || 0) + 1 })
  }
  // 按年月倒序（最新的月份在前）
  return [...map.entries()]
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .map(([, v]) => [v.label, v.count])
}

/** 作者列表：API 作者数组 → communityAuthors 形状（复用 adaptAuthor） */
export function toAuthorList(authors) {
  return (authors || []).map(adaptAuthor)
}

/**
 * 站长资料：把 /api/profile 的返回转成前端 profile 对象形状。
 * 后端字段是 snake_case（tech_stack/focus），前端用 camelCase（techStack/focus）。
 * 后端不返回 socials / location（这俩是前端装饰，不属于博客数据），
 * 所以从 fallback（data.js 默认 profile）里补进来，保证页面不缺字段。
 */
export function adaptProfile(p, fallback = {}) {
  return {
    ...fallback, // 先铺一层默认值（含 socials / location）
    id: p?.id,
    name: p?.name || fallback.name,
    avatar: p?.avatar || fallback.avatar,
    role: p?.role || fallback.role,
    bio: p?.bio || fallback.bio,
    email: p?.email || fallback.email,
    techStack: p?.tech_stack || fallback.techStack || [],
    focus: p?.focus || fallback.focus || [],
    following: p?.following ?? fallback.following ?? 0,
    followers: p?.followers ?? fallback.followers ?? 0,
    // 后端返回的真实统计优先；没有就用默认值
    stats: p?.stats || fallback.stats || { articles: 0, views: 0, likes: 0 }
  }
}

/**
 * 评论树：后端返回平铺列表（每条带 parent_id：null=顶级，有值=回复），
 * 这里组两级树：顶级评论 + 其下 replies 数组。
 * 后端只允许回复顶级评论，所以最多两级，不需要递归。
 * 若某回复的父评论已被删（parent_id 指向不存在的 id），把它当作顶级展示，不丢弃。
 * 后端已按 created_at ASC 返回，这里保持原顺序即可。
 */
export function toCommentTree(list) {
  const arr = Array.isArray(list) ? list : []
  const byId = new Map()
  const roots = []
  // 第一遍：建 id → 节点 索引，每条都挂上 replies 数组
  for (const c of arr) {
    byId.set(c.id, { ...c, replies: [] })
  }
  // 第二遍：回复挂到父评论的 replies 下；找不到父的（父被删）当作顶级
  for (const c of arr) {
    const node = byId.get(c.id)
    if (c.parent_id != null && byId.has(c.parent_id)) {
      byId.get(c.parent_id).replies.push(node)
    } else {
      roots.push(node)
    }
  }
  return roots
}
