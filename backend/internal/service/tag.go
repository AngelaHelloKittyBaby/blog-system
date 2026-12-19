package service

import (
	"context"

	"blog/backend/internal/dto"
	"blog/backend/internal/repository"
)

// TagService 标签业务。
type TagService struct {
	repo repository.TagRepository
}

func NewTagService(repo repository.TagRepository) *TagService {
	return &TagService{repo: repo}
}

// List 返回标签列表（带每标签的文章数），repository 已按文章数倒序排好。
func (s *TagService) List(ctx context.Context) ([]dto.TagItem, error) {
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
	return items, nil
}
