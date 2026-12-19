// Package service 是业务逻辑层。
// 它编排 repository，做参数约束、权限判断、事务等业务规则。
// 注意：service 不 import gin，也不知道 HTTP 的存在。
package service

import (
	"context"

	"blog/backend/internal/dto"
	"blog/backend/internal/model"
	"blog/backend/internal/repository"
)

type ArticleService struct {
	repo repository.ArticleRepository
}

func NewArticleService(repo repository.ArticleRepository) *ArticleService {
	return &ArticleService{repo: repo}
}

// normalizePage 统一处理分页参数的兜底与上限。
// 抽成私有方法：List 和 ListByAuthor 都要分页，避免复制粘贴。
func normalizePage(page, size int) (int, int) {
	if page < 1 {
		page = 1
	}
	if size < 1 {
		size = 10
	}
	if size > 50 {
		size = 50 // 硬上限，防止一次查太多
	}
	return page, size
}

// toListResponse 把 model 文章列表转成前端需要的分页响应 DTO。
// 也是复用：按分类查和按作者查，转换逻辑完全一样。
func toListResponse(articles []model.Article, total int64, page, size int) *dto.ArticleListResponse {
	items := make([]dto.ArticleListItem, 0, len(articles))
	for i := range articles {
		items = append(items, dto.NewArticleListItem(&articles[i]))
	}
	return &dto.ArticleListResponse{
		Items: items,
		Total: total,
		Page:  page,
		Size:  size,
	}
}

// List 获取文章分页列表（可按分类 slug 筛选）。首页/归档页用。
func (s *ArticleService) List(ctx context.Context, page, size int, category string) (*dto.ArticleListResponse, error) {
	page, size = normalizePage(page, size)

	articles, total, err := s.repo.List(ctx, repository.ArticleQuery{
		Page:         page,
		Size:         size,
		CategorySlug: category,
	})
	if err != nil {
		return nil, err
	}
	return toListResponse(articles, total, page, size), nil
}

// ListByAuthor 获取某作者的文章分页列表。作者主页用。
// 复用同一套查询与转换，只是多带了 AuthorID 过滤条件。
func (s *ArticleService) ListByAuthor(ctx context.Context, authorID uint, page, size int) (*dto.ArticleListResponse, error) {
	page, size = normalizePage(page, size)

	articles, total, err := s.repo.List(ctx, repository.ArticleQuery{
		Page:     page,
		Size:     size,
		AuthorID: authorID,
	})
	if err != nil {
		return nil, err
	}
	return toListResponse(articles, total, page, size), nil
}

// Detail 获取文章详情。
func (s *ArticleService) Detail(ctx context.Context, id uint) (*dto.ArticleDetail, error) {
	article, err := s.repo.GetByID(ctx, id)
	if err != nil {
		return nil, err // ErrNotFound 透传，handler 翻译成 404
	}
	return &dto.ArticleDetail{
		ArticleListItem: dto.NewArticleListItem(article),
		Content:         article.Content, // 详情页才带正文
	}, nil
}

// SiteStats 全站统计：已发布文章数、总阅读、总点赞。侧边栏展示用。
func (s *ArticleService) SiteStats(ctx context.Context) (*dto.StatsResponse, error) {
	articles, views, likes, err := s.repo.SiteStats(ctx)
	if err != nil {
		return nil, err
	}
	return &dto.StatsResponse{
		Articles: articles,
		Views:    views,
		Likes:    likes,
	}, nil
}
