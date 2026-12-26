// Package service 是业务逻辑层。
// 它编排 repository，做参数约束、权限判断、事务等业务规则。
// 注意：service 不 import gin，也不知道 HTTP 的存在。
package service

import (
	"context"

	"blog/backend/internal/cache"
	"blog/backend/internal/dto"
	"blog/backend/internal/repository"
)

// LikeService 点赞业务。
// 注入 articleRepo 是为了在 toggle 前校验文章存在（给不存在的文章点赞应返回 404）。
type LikeService struct {
	cache       cache.Cache
	likeRepo    repository.LikeRepository
	articleRepo repository.ArticleRepository
}

// NewLikeService 构造函数。
func NewLikeService(likeRepo repository.LikeRepository, articleRepo repository.ArticleRepository, caches ...cache.Cache) *LikeService {
	s := &LikeService{likeRepo: likeRepo, articleRepo: articleRepo}
	if len(caches) > 0 {
		s.cache = caches[0]
	}
	return s
}

// Toggle 切换当前用户对某篇文章的点赞状态。
func (s *LikeService) Toggle(ctx context.Context, userID, articleID uint) (*dto.LikeToggleResp, error) {
	// 校验文章存在：查不到透传 ErrNotFound，handler 翻译成 404
	if _, err := s.articleRepo.GetByID(ctx, articleID); err != nil {
		return nil, err
	}
	liked, count, err := s.likeRepo.ToggleLike(ctx, userID, articleID)
	if err != nil {
		return nil, err
	}
	if s.cache != nil {
		s.cache.Del(ctx, cache.KeyStatsSite, cache.KeyProfile)
	}
	return &dto.LikeToggleResp{Liked: liked, Count: count}, nil
}
