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
	PublishedAt    *time.Time    `json:"published_at"`
}

// NewArticleListItem 把 model 转换成 DTO。
// 转换逻辑集中在这里，以后 model 加字段只需改这一处。
func NewArticleListItem(a *model.Article) ArticleListItem {
	tags := make([]string, 0, len(a.Tags))
	for _, tag := range a.Tags {
		tags = append(tags, tag.Name)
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
		PublishedAt:    a.PublishedAt,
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
