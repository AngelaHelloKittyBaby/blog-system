package repository

import (
	"context"
	"errors"

	"blog/backend/internal/model"

	"gorm.io/gorm"
)

// UserRepository 登录/注册相关的数据访问。
// 它和 AuthorRepository 都操作 users 表，但语义分开：
//   - AuthorRepository 面向「展示作者」，只读
//   - UserRepository 面向「认证」，需要按用户名查 + 创建
type UserRepository interface {
	FindByUsername(ctx context.Context, username string) (*model.User, error) // 登录/注册查重
	FindByID(ctx context.Context, id uint) (*model.User, error)             // /me 凭 uid 取当前用户
	Create(ctx context.Context, u *model.User) error                        // 注册落库
	Update(ctx context.Context, u *model.User) error                        // 保存用户（编辑资料用）
}

type gormUserRepository struct {
	db *gorm.DB
}

func NewUserRepository(db *gorm.DB) UserRepository {
	return &gormUserRepository{db: db}
}

// FindByUsername 按用户名查。查不到返回 model.ErrNotFound（service 据此判断「用户名可用」或「登录失败」）。
func (r *gormUserRepository) FindByUsername(ctx context.Context, username string) (*model.User, error) {
	var u model.User
	err := r.db.WithContext(ctx).Where("username = ?", username).First(&u).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, model.ErrNotFound
		}
		return nil, err
	}
	return &u, nil
}

func (r *gormUserRepository) FindByID(ctx context.Context, id uint) (*model.User, error) {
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

// Create 插入新用户。Username 有唯一索引，并发重复注册会触发数据库错误——
// service 层会先查重再调用，个人博客量级下足够；如需绝对严谨可在此捕获唯一键冲突错误。
func (r *gormUserRepository) Create(ctx context.Context, u *model.User) error {
	return r.db.WithContext(ctx).Create(u).Error
}

// Update 保存用户（全字段更新）。
// 调用方应先 FindByID 取出完整用户、修改部分字段后再 Save——
// 这样未传的字段会保留数据库里的原值，不会被零值覆盖。
func (r *gormUserRepository) Update(ctx context.Context, u *model.User) error {
	return r.db.WithContext(ctx).Save(u).Error
}
