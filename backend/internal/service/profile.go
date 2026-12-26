package service

import (
	"context"

	"blog/backend/internal/cache"
	"blog/backend/internal/dto"
	"blog/backend/internal/repository"
)

// ProfileService 站长资料业务。
// 站长信息来自 authorRepo.GetOwner，统计数据复用 articleRepo.AuthorStats。
type ProfileService struct {
	authorRepo  repository.AuthorRepository
	articleRepo repository.ArticleRepository
	cache       cache.Cache
}

func NewProfileService(authorRepo repository.AuthorRepository, articleRepo repository.ArticleRepository, caches ...cache.Cache) *ProfileService {
	s := &ProfileService{authorRepo: authorRepo, articleRepo: articleRepo}
	if len(caches) > 0 {
		s.cache = caches[0]
	}
	return s
}

// Get 返回站长资料 + 该站长的文章统计。
// 字段映射到前端 profile 对象：Nickname→name，Identity→role。
func (s *ProfileService) Get(ctx context.Context) (*dto.ProfileResponse, error) {
	var cached dto.ProfileResponse
	if s.cache != nil && s.cache.Get(ctx, cache.KeyProfile, &cached) {
		return &cached, nil
	}
	owner, err := s.authorRepo.GetOwner(ctx)
	if err != nil {
		return nil, err
	}

	// 复用作者统计：文章数、总阅读、总点赞
	articles, views, likes, err := s.articleRepo.AuthorStats(ctx, owner.ID)
	if err != nil {
		return nil, err
	}

	resp := &dto.ProfileResponse{
		ID:        owner.ID,
		Name:      owner.Nickname,
		Avatar:    owner.Avatar,
		Role:      owner.Identity,
		Bio:       owner.Bio,
		Email:     owner.Email,
		TechStack: owner.TechStack,
		Focus:     owner.Focus,
		Following: owner.Following,
		Followers: owner.Followers,
	}
	resp.Stats.Articles = articles
	resp.Stats.Views = views
	resp.Stats.Likes = likes
	if s.cache != nil {
		s.cache.Set(ctx, cache.KeyProfile, resp, cache.TTLProfile)
	}
	return resp, nil
}
