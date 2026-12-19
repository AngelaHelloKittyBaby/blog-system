package service

import (
	"context"

	"blog/backend/internal/dto"
	"blog/backend/internal/repository"
)

// CategoryService 分类业务。
// 依赖两个 repository：categoryRepo 查分类本身，articleRepo 统计每类文章数。
type CategoryService struct {
	categoryRepo repository.CategoryRepository
	articleRepo  repository.ArticleRepository
}

func NewCategoryService(categoryRepo repository.CategoryRepository, articleRepo repository.ArticleRepository) *CategoryService {
	return &CategoryService{categoryRepo: categoryRepo, articleRepo: articleRepo}
}

// List 返回分类列表，并为每个分类统计已发布文章数。
// 左侧导航栏要显示「分类名 (n)」，ArticleCount 就是那个 n。
func (s *CategoryService) List(ctx context.Context) ([]dto.CategoryItem, error) {
	cats, err := s.categoryRepo.List(ctx)
	if err != nil {
		return nil, err
	}

	items := make([]dto.CategoryItem, 0, len(cats))
	for _, c := range cats {
		// 统计失败不影响分类展示，文章数给 0 即可（容错，不让整个接口崩）
		count, _ := s.articleRepo.CountByCategory(ctx, c.ID)
		items = append(items, dto.CategoryItem{
			ID:           c.ID,
			Name:         c.Name,
			Slug:         c.Slug,
			Sort:         c.Sort,
			ArticleCount: count,
		})
	}
	return items, nil
}
