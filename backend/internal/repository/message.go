package repository

import (
	"context"
	"errors"

	"blog/backend/internal/model"

	"gorm.io/gorm"
)

// MessageRepository 是留言板数据访问的「接口」，service 层只依赖它（依赖倒置）。
type MessageRepository interface {
	// List 查留言（含作者信息），按发表时间倒序（最新的在上面）。
	// targetUserID 为 nil 时查全部；非 nil 时只查「给该用户」的留言（target_user_id = ?）。
	// GORM 软删除自动过滤已删除留言，无需手动加 deleted_at IS NULL。
	List(ctx context.Context, targetUserID *uint) ([]model.Message, error)

	// GetByID 按主键查单条留言（含作者）。查不到返回 model.ErrNotFound。
	GetByID(ctx context.Context, id uint) (*model.Message, error)

	// Create 插入一条新留言。
	Create(ctx context.Context, m *model.Message) error

	// DeleteWithReplies 事务内软删：该留言本身 + 它的所有直接回复（parent_id = id）。
	// 业务上只允许两级（只能回复顶级留言），删顶级时把回复一起删掉，避免孤儿数据。
	DeleteWithReplies(ctx context.Context, id uint) error
}

// gormMessageRepository 是接口的 GORM 实现。
type gormMessageRepository struct {
	db *gorm.DB
}

// NewMessageRepository 构造函数，返回接口类型。
func NewMessageRepository(db *gorm.DB) MessageRepository {
	return &gormMessageRepository{db: db}
}

// List 查留言，Preload 作者避免 N+1；按时间倒序（最新留言在最上面）。
// targetUserID 非 nil 时追加 WHERE target_user_id = ?，只取给某个用户的留言。
func (r *gormMessageRepository) List(ctx context.Context, targetUserID *uint) ([]model.Message, error) {
	var messages []model.Message
	q := r.db.WithContext(ctx).Preload("Author")
	if targetUserID != nil {
		q = q.Where("target_user_id = ?", *targetUserID)
	}
	err := q.Order("created_at DESC").Find(&messages).Error
	if err != nil {
		return nil, err
	}
	return messages, nil
}

// GetByID 查单条留言，带作者。查不到翻译成领域错误 model.ErrNotFound。
func (r *gormMessageRepository) GetByID(ctx context.Context, id uint) (*model.Message, error) {
	var message model.Message
	err := r.db.WithContext(ctx).
		Preload("Author").
		First(&message, id).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, model.ErrNotFound
		}
		return nil, err
	}
	return &message, nil
}

// Create 插入留言。
func (r *gormMessageRepository) Create(ctx context.Context, m *model.Message) error {
	return r.db.WithContext(ctx).Create(m).Error
}

// DeleteWithReplies 事务软删：先删直接回复，再删自身。两个操作同事务，要么都成功要么都回滚。
func (r *gormMessageRepository) DeleteWithReplies(ctx context.Context, id uint) error {
	return r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		// 1. 软删所有直接回复（parent_id = 这条留言的 id）
		if err := tx.Where("parent_id = ?", id).Delete(&model.Message{}).Error; err != nil {
			return err
		}
		// 2. 软删这条留言本身（按主键）
		if err := tx.Delete(&model.Message{}, id).Error; err != nil {
			return err
		}
		return nil
	})
}
