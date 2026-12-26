package repository

import (
	"context"
	"errors"

	"blog/backend/internal/model"

	"gorm.io/gorm"
)

// SaveRepository 收藏数据访问接口。
type SaveRepository interface {
	// ToggleSave 切换收藏：已收藏→删（返回 false），未收藏→插（返回 true）。
	// 收藏不维护冗余计数，所以比点赞的 ToggleLike 简单：单表操作本身就是原子的，不需要事务。
	ToggleSave(ctx context.Context, userID, articleID uint) (saved bool, err error)

	// SavedArticleIDs 批量查 userID 对这批文章是否收藏，返回 map[articleID]true。
	// 用于文章列表/详情页给每篇文章标「我是否收藏」，一次查询避免 N+1。
	SavedArticleIDs(ctx context.Context, userID uint, articleIDs []uint) (map[uint]bool, error)
}

// gormSaveRepository 是接口的 GORM 实现。
type gormSaveRepository struct {
	db *gorm.DB
}

// NewSaveRepository 构造函数，返回接口类型。
func NewSaveRepository(db *gorm.DB) SaveRepository {
	return &gormSaveRepository{db: db}
}

// ToggleSave 切换收藏状态。
func (r *gormSaveRepository) ToggleSave(ctx context.Context, userID, articleID uint) (bool, error) {
	var existing model.ArticleSave
	err := r.db.WithContext(ctx).Where("user_id = ? AND article_id = ?", userID, articleID).First(&existing).Error
	switch {
	case err == nil:
		// 已收藏 → 取消（模型没有 DeletedAt，GORM 执行真 DELETE）
		if err := r.db.WithContext(ctx).Delete(&existing).Error; err != nil {
			return false, err
		}
		return false, nil
	case errors.Is(err, gorm.ErrRecordNotFound):
		// 未收藏 → 收藏
		if err := r.db.WithContext(ctx).Create(&model.ArticleSave{UserID: userID, ArticleID: articleID}).Error; err != nil {
			return false, err
		}
		return true, nil
	default:
		return false, err
	}
}

// SavedArticleIDs 批量查「这批文章里哪些被 userID 收藏过」。
func (r *gormSaveRepository) SavedArticleIDs(ctx context.Context, userID uint, articleIDs []uint) (map[uint]bool, error) {
	result := make(map[uint]bool)
	if userID == 0 || len(articleIDs) == 0 {
		return result, nil
	}
	var ids []uint
	err := r.db.WithContext(ctx).Model(&model.ArticleSave{}).
		Where("user_id = ? AND article_id IN ?", userID, articleIDs).
		Pluck("article_id", &ids).Error
	if err != nil {
		return nil, err
	}
	for _, id := range ids {
		result[id] = true
	}
	return result, nil
}
