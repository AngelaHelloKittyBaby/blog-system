package repository

import (
	"context"
	"errors"

	"blog/backend/internal/model"

	"gorm.io/gorm"
)

// AuthorRepository 作者数据访问接口。
// 作者本质上就是 users 表里的用户，这里单独抽接口是为了语义清晰——
// 「查作者」和「查登录用户」虽然是同一张表，但业务含义不同。
type AuthorRepository interface {
	List(ctx context.Context) ([]model.User, error) // 所有作者（用户）
	GetByID(ctx context.Context, id uint) (*model.User, error)
	// GetOwner 返回站长：优先取 role=admin 的用户，没有就取第一个用户。
	// 用于 /api/profile（首页/侧栏的自我介绍卡片）。
	GetOwner(ctx context.Context) (*model.User, error)
}

type gormAuthorRepository struct {
	db *gorm.DB
}

func NewAuthorRepository(db *gorm.DB) AuthorRepository {
	return &gormAuthorRepository{db: db}
}

// List 返回所有用户，按 id 升序。
func (r *gormAuthorRepository) List(ctx context.Context) ([]model.User, error) {
	var list []model.User
	err := r.db.WithContext(ctx).Order("id ASC").Find(&list).Error
	return list, err
}

func (r *gormAuthorRepository) GetByID(ctx context.Context, id uint) (*model.User, error) {
	var u model.User
	err := r.db.WithContext(ctx).First(&u, id).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, model.ErrNotFound
		}
		return nil, err
	}
	return &u, nil
}

// GetOwner 返回站长：先找 role=admin，找不到就退化为 id 最小的用户。
// Order("id ASC").First 保证即使没有 admin 也能稳定返回第一个用户。
func (r *gormAuthorRepository) GetOwner(ctx context.Context) (*model.User, error) {
	var u model.User
	err := r.db.WithContext(ctx).
		Where("role = ?", "admin").
		Order("id ASC").
		First(&u).Error
	if err == nil {
		return &u, nil
	}
	// 没有 admin：退化为取第一个用户
	if errors.Is(err, gorm.ErrRecordNotFound) {
		err = r.db.WithContext(ctx).Order("id ASC").First(&u).Error
		if err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return nil, model.ErrNotFound
			}
			return nil, err
		}
		return &u, nil
	}
	return nil, err
}
