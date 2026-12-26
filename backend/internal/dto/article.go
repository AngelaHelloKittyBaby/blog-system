// Package dto 定义 API 的请求/响应结构体（Data Transfer Object）。
// 原则：model 决定"怎么存"，dto 决定"怎么给前端看"，两者解耦。
package dto

import (
	"blog/backend/internal/model"
	"time"
)

// Category Brief 分类的精简视图，只暴露前端需要的字段。
type CategoryBrief struct {
	ID   uint   `json:"id"`
	Name string `json:"name"`
	Slug string `json:"slug"`
}

// AuthorBrief 作者的精简视图--注意没有Email/Role,
// 列表页不需要，也不该随便暴露。
type AuthorBrief struct {
	ID       uint   `json:"id"`
	Nickname string `json:"nickname"`
	Avatar   string `json:"avatar"`
}

// ArticleListItem 是列表页一篇文章的形状。
type ArticleListItem struct {
	ID             uint          `json:"id"`
	Title          string        `json:"title"`
	Slug           string        `json:"slug"`
	Summary        string        `json:"summary"`
	Cover          string        `json:"cover"`
	Category       CategoryBrief `json:"category"`
	Author         AuthorBrief   `json:"author"`
	Tags           []string      `json:"tags"`
	Pinned         bool          `json:"pinned"`
	ReadingMinutes int           `json:"reading_minutes"`
	Views          int           `json:"views"`
	Likes          int           `json:"likes"`
	LikedByMe      bool          `json:"liked_by_me"` // 当前登录用户是否点赞（未登录恒为 false）
	SavedByMe      bool          `json:"saved_by_me"` // 当前登录用户是否收藏（未登录恒为 false）
	PublishedAt    *time.Time    `json:"published_at"`
	Status         string        `json:"status"`     // draft / published，管理页区分草稿用（公开列表恒为 published）
	UpdatedAt      time.Time     `json:"updated_at"` // 最后更新时间，管理页展示
}

// NewArticleListItem 把 model 转换成 DTO。
// 转换逻辑集中在这里，以后 model 加字段只需改这一处。
func NewArticleListItem(a *model.Article) ArticleListItem {
	tags := make([]string, 0, len(a.Tags))
	for _, tag := range a.Tags {
		tags = append(tags, tag.Name)
	}
	publishedAt := a.PublishedAt
	if publishedAt != nil && publishedAt.After(time.Now()) {
		now := time.Now()
		publishedAt = &now
	}
	return ArticleListItem{
		ID:      a.ID,
		Title:   a.Title,
		Slug:    a.Slug,
		Summary: a.Summary,
		Cover:   a.Cover,
		Category: CategoryBrief{
			ID:   a.Category.ID,
			Name: a.Category.Name,
			Slug: a.Category.Slug,
		},
		Author: AuthorBrief{
			ID:       a.Author.ID,
			Nickname: a.Author.Nickname,
			Avatar:   a.Author.Avatar,
		},
		Tags:           tags,
		Pinned:         a.Pinned,
		ReadingMinutes: a.ReadingMinutes,
		Views:          a.Views,
		Likes:          a.Likes,
		PublishedAt:    publishedAt,
		Status:         a.Status,
		UpdatedAt:      a.UpdatedAt,
	}
}

// ArticleDetail 详情页 = 列表项 + 正文。
// 用「结构体嵌入」复用列表项的所有字段，不用复制粘贴一遍。
type ArticleDetail struct {
	ArticleListItem
	Content string `json:"content"`
}

// ArticleListResponse 列表接口的完整返回（含分页信息）。
type ArticleListResponse struct {
	Items []ArticleListItem `json:"items"`
	Total int64             `json:"total"` // 总条数，前端算总页数用
	Page  int               `json:"page"`
	Size  int               `json:"size"`
}

// CreateArticleReq 创建文章的请求体（admin 发布文章用）。
// 前端传 category_slug（分类的 URL 标识），service 层负责转成 category_id；
// tags 是标签名字符串数组，后端 find-or-create 后关联到文章。
type CreateArticleReq struct {
	Title        string   `json:"title" binding:"required"`         // 标题，必填
	Content      string   `json:"content" binding:"required"`       // Markdown 正文，必填
	CategorySlug string   `json:"category_slug" binding:"required"` // 分类 slug，必填（后端转 id）
	Summary      string   `json:"summary"`                          // 摘要，可选
	Cover        string   `json:"cover"`                            // 封面图 URL，可选
	Tags         []string `json:"tags"`                             // 标签名列表，可选
	Status       string   `json:"status"`                           // 可选：draft 存草稿 / published 发布（默认 published）
}

// UpdateArticleReq 编辑文章的请求体（admin 修改自己的文章用）。
// 不含 slug（保持 URL 稳定，外链不失效）；status 可选，用来切换发布状态：
//   - 不传 / 空串 → 不改变当前状态（M6 的普通编辑行为）
//   - "draft"     → 取消发布，退回草稿
//   - "published" → 发布（草稿变已发布）
type UpdateArticleReq struct {
	Title        string   `json:"title" binding:"required"`
	Content      string   `json:"content" binding:"required"`
	CategorySlug string   `json:"category_slug" binding:"required"`
	Summary      string   `json:"summary"`
	Cover        string   `json:"cover"`
	Tags         []string `json:"tags"`
	Status       string   `json:"status"` // 可选：空=不改状态；draft/published=切换
}
