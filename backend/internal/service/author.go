package service

import (
	"context"

	"blog/backend/internal/dto"
	"blog/backend/internal/repository"
)

// AuthorService 作者业务。
// 作者的文章数、总阅读、总点赞都来自 articleRepo，作者基本信息来自 authorRepo。
type AuthorService struct {
	authorRepo  repository.AuthorRepository
	articleRepo repository.ArticleRepository
}

func NewAuthorService(authorRepo repository.AuthorRepository, articleRepo repository.ArticleRepository) *AuthorService {
	return &AuthorService{authorRepo: authorRepo, articleRepo: articleRepo}
}

// List 返回作者列表，每个作者带已发布文章数。
func (s *AuthorService) List(ctx context.Context) ([]dto.AuthorItem, error) {
	authors, err := s.authorRepo.List(ctx)
	if err != nil {
		return nil, err
	}

	items := make([]dto.AuthorItem, 0, len(authors))
	for _, a := range authors {
		count, _ := s.articleRepo.CountByAuthor(ctx, a.ID)
		items = append(items, dto.AuthorItem{
			ID:           a.ID,
			Nickname:     a.Nickname,
			Avatar:       a.Avatar,
			Bio:          a.Bio,
			Identity:     a.Identity,
			ArticleCount: count,
			Following:    a.Following,
			Followers:    a.Followers,
		})
	}
	return items, nil
}

// Detail 返回作者详情：基本信息 + 文章数 + 总阅读 + 总点赞。
// 查不到作者时返回 model.ErrNotFound，由 handler 翻译成 404。
func (s *AuthorService) Detail(ctx context.Context, id uint) (*dto.AuthorDetail, error) {
	author, err := s.authorRepo.GetByID(ctx, id)
	if err != nil {
		return nil, err
	}

	// 一次聚合查询拿到文章数、总阅读、总点赞
	articles, views, likes, err := s.articleRepo.AuthorStats(ctx, id)
	if err != nil {
		return nil, err
	}

	return &dto.AuthorDetail{
		AuthorItem: dto.AuthorItem{
			ID:           author.ID,
			Nickname:     author.Nickname,
			Avatar:       author.Avatar,
			Bio:          author.Bio,
			Identity:     author.Identity,
			ArticleCount: articles,
			Following:    author.Following,
			Followers:    author.Followers,
		},
		Views: views,
		Likes: likes,
	}, nil
}
