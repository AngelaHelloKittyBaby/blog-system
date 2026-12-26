// Package repository 是数据访问层。
// 只负责"怎么存取数据"，不负责"该不该这么查"（那是 service 的事）。
package repository

import (
	"context"
	"errors"

	"blog/backend/internal/model"

	"gorm.io/gorm"
)

// LikeRepository 点赞数据访问接口。
type LikeRepository interface {
	// ToggleLike 切换点赞状态：
	//   - 已点赞 → 删除记录，articles.likes -1，返回 liked=false
	//   - 未点赞 → 插入记录，articles.likes +1，返回 liked=true
	// 整个过程在一个事务里，保证「点赞记录」和「冗余计数」要么都变要么都不变。
	// 返回值 count 是操作后该文章的最新点赞总数。
	ToggleLike(ctx context.Context, userID, articleID uint) (liked bool, count int, err error)

	// LikedArticleIDs 批量查询 userID 对 articleIDs 这批文章是否点过赞，
	// 返回 map[articleID]true（只包含点过赞的）。
	// 用于文章列表/详情页给每篇文章标「我是否点赞」，一次查询搞定，避免 N+1。
	LikedArticleIDs(ctx context.Context, userID uint, articleIDs []uint) (map[uint]bool, error)
}

// gormLikeRepository 是接口的 GORM 实现。
type gormLikeRepository struct {
	db *gorm.DB
}

// NewLikeRepository 构造函数，返回接口类型。
func NewLikeRepository(db *gorm.DB) LikeRepository {
	return &gormLikeRepository{db: db}
}

// ToggleLike 切换点赞，事务内同时维护 articles.likes 冗余计数。
func (r *gormLikeRepository) ToggleLike(ctx context.Context, userID, articleID uint) (bool, int, error) {
	var liked bool
	err := r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		// 1. 查是否已存在点赞记录
		var existing model.ArticleLike
		err := tx.Where("user_id = ? AND article_id = ?", userID, articleID).First(&existing).Error
		switch {
		case err == nil:
			// 已点赞 → 取消：硬删记录（模型没有 DeletedAt，GORM 执行真 DELETE），计数 -1
			if err := tx.Delete(&existing).Error; err != nil {
				return err
			}
			liked = false
		case errors.Is(err, gorm.ErrRecordNotFound):
			// 未点赞 → 点赞：插入记录，计数 +1
			if err := tx.Create(&model.ArticleLike{UserID: userID, ArticleID: articleID}).Error; err != nil {
				return err
			}
			liked = true
		default:
			return err
		}

		// 2. 维护 articles.likes 冗余计数。
		//    UpdateColumn 跳过 GORM 钩子和零值判断，直接执行 SET likes = likes ± 1。
		//    取消时加 likes > 0 条件，防止计数被扣成负数。
		if liked {
			return tx.Model(&model.Article{}).Where("id = ?", articleID).
				UpdateColumn("likes", gorm.Expr("likes + 1")).Error
		}
		return tx.Model(&model.Article{}).Where("id = ? AND likes > 0", articleID).
			UpdateColumn("likes", gorm.Expr("likes - 1")).Error
	})
	if err != nil {
		return false, 0, err
	}

	// 3. 事务结束后回查最新点赞数返回给前端
	var article model.Article
	if err := r.db.WithContext(ctx).Select("likes").First(&article, articleID).Error; err != nil {
		return liked, 0, err
	}
	return liked, article.Likes, nil
}

// LikedArticleIDs 批量查「这批文章里哪些被 userID 点过赞」。
func (r *gormLikeRepository) LikedArticleIDs(ctx context.Context, userID uint, articleIDs []uint) (map[uint]bool, error) {
	result := make(map[uint]bool)
	// 未登录（userID=0）或没有要查的文章，直接返回空 map，不查库
	if userID == 0 || len(articleIDs) == 0 {
		return result, nil
	}
	var likedIDs []uint
	err := r.db.WithContext(ctx).Model(&model.ArticleLike{}).
		Where("user_id = ? AND article_id IN ?", userID, articleIDs).
		Pluck("article_id", &likedIDs).Error // Pluck 只取一列到切片，比查整行轻
	if err != nil {
		return nil, err
	}
	for _, id := range likedIDs {
		result[id] = true
	}
	return result, nil
}
