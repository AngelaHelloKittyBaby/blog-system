package repository

import (
	"context"
	"errors"

	"blog/backend/internal/model"

	"gorm.io/gorm"
)

// CommentRepository 是评论数据访问的「接口」。
// service 层只依赖这个接口，不依赖具体实现——和 ArticleRepository 一样的依赖倒置。
type CommentRepository interface {
	// ListByArticle 查某篇文章的全部评论（含作者信息），按发表时间正序（最早的在上面）。
	// GORM 软删除自动过滤已删除的评论，无需手动加 deleted_at IS NULL。
	ListByArticle(ctx context.Context, articleID uint) ([]model.Comment, error)

	// GetByID 按主键查单条评论（含作者）。查不到返回 model.ErrNotFound。
	GetByID(ctx context.Context, id uint) (*model.Comment, error)

	// Create 插入一条新评论。GORM 会把 comment.AuthorID / ArticleID / ParentID 写进列。
	Create(ctx context.Context, c *model.Comment) error

	// DeleteWithReplies 事务内软删：该评论本身 + 它的所有直接子回复（parent_id = id）。
	// 因为业务上只允许两级（只能回复顶级评论），删掉顶级时把它的回复一起删掉，
	// 避免出现「父评论没了、回复还挂着」的孤儿数据。
	DeleteWithReplies(ctx context.Context, id uint) error
}

// gormCommentRepository 是接口的 GORM 实现。
type gormCommentRepository struct {
	db *gorm.DB
}

// NewCommentRepository 构造函数，返回接口类型。
func NewCommentRepository(db *gorm.DB) CommentRepository {
	return &gormCommentRepository{db: db}
}

// ListByArticle 查某文章的全部评论，Preload 作者避免 N+1。
func (r *gormCommentRepository) ListByArticle(ctx context.Context, articleID uint) ([]model.Comment, error) {
	var comments []model.Comment
	err := r.db.WithContext(ctx).
		Preload("Author"). // 一次性带出每条评论的作者（昵称/头像），不用循环再查
		Where("article_id = ?", articleID).
		Order("created_at ASC"). // 评论按时间正序：先发表的在上
		Find(&comments).Error
	if err != nil {
		return nil, err
	}
	return comments, nil
}

// GetByID 查单条评论，带作者。查不到翻译成领域错误 model.ErrNotFound。
func (r *gormCommentRepository) GetByID(ctx context.Context, id uint) (*model.Comment, error) {
	var comment model.Comment
	err := r.db.WithContext(ctx).
		Preload("Author").
		First(&comment, id).Error // First 按主键查，查不到返回 gorm.ErrRecordNotFound
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, model.ErrNotFound
		}
		return nil, err
	}
	return &comment, nil
}

// Create 插入评论。
func (r *gormCommentRepository) Create(ctx context.Context, c *model.Comment) error {
	return r.db.WithContext(ctx).Create(c).Error
}

// DeleteWithReplies 事务软删：先删直接子回复，再删自身。
// 两个操作在同一个事务里，要么都成功要么都回滚，不会出现「删了回复没删主评论」的中间态。
func (r *gormCommentRepository) DeleteWithReplies(ctx context.Context, id uint) error {
	return r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		// 1. 软删所有直接回复（parent_id = 这条评论的 id）
		//    GORM 的 Delete 对带 DeletedAt 字段的模型自动走软删（写 deleted_at）
		if err := tx.Where("parent_id = ?", id).Delete(&model.Comment{}).Error; err != nil {
			return err
		}
		// 2. 软删这条评论本身（按主键）
		if err := tx.Delete(&model.Comment{}, id).Error; err != nil {
			return err
		}
		return nil
	})
}
