package service

import (
	"context"

	"blog/backend/internal/cache"
	"blog/backend/internal/dto"
	"blog/backend/internal/repository"
)

// TagService 标签业务。
type TagService struct {
	repo  repository.TagRepository
	cache cache.Cache
}

func NewTagService(repo repository.TagRepository, caches ...cache.Cache) *TagService {
	s := &TagService{repo: repo}
	if len(caches) > 0 {
		s.cache = caches[0]
	}
	return s
}

// List 返回标签列表（带每标签的文章数），repository 已按文章数倒序排好。
func (s *TagService) List(ctx context.Context) ([]dto.TagItem, error) {
	var cached []dto.TagItem
	if s.cache != nil && s.cache.Get(ctx, cache.KeyTagsList, &cached) {
		return cached, nil
	}
	rows, err := s.repo.ListWithCount(ctx)
	if err != nil {
		return nil, err
	}
	items := make([]dto.TagItem, 0, len(rows))
	for _, r := range rows {
		items = append(items, dto.TagItem{
			ID:           r.ID,
			Name:         r.Name,
			Slug:         r.Slug,
			ArticleCount: r.ArticleCount,
		})
	}
	if s.cache != nil {
		s.cache.Set(ctx, cache.KeyTagsList, items, cache.TTLTags)
	}
	return items, nil
}
