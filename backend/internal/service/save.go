package service

import (
	"context"

	"blog/backend/internal/dto"
	"blog/backend/internal/repository"
)

// SaveService 收藏业务。注入 articleRepo 是为了 toggle 前校验文章存在。
type SaveService struct {
	saveRepo    repository.SaveRepository
	articleRepo repository.ArticleRepository
}

// NewSaveService 构造函数。
func NewSaveService(saveRepo repository.SaveRepository, articleRepo repository.ArticleRepository) *SaveService {
	return &SaveService{saveRepo: saveRepo, articleRepo: articleRepo}
}

// Toggle 切换当前用户对某篇文章的收藏状态。
func (s *SaveService) Toggle(ctx context.Context, userID, articleID uint) (*dto.SaveToggleResp, error) {
	// 校验文章存在：查不到透传 ErrNotFound，handler 翻译成 404
	if _, err := s.articleRepo.GetByID(ctx, articleID); err != nil {
		return nil, err
	}
	saved, err := s.saveRepo.ToggleSave(ctx, userID, articleID)
	if err != nil {
		return nil, err
	}
	return &dto.SaveToggleResp{Saved: saved}, nil
}
