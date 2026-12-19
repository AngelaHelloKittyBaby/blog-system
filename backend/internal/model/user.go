package model

import (
	"time"

	"gorm.io/gorm"
)

// User 用户模型
// 业务字段：
//   - Username 登录用的用户名，唯一且必填
//   - PasswordHash 登录用的用户名，唯一且必填
//   - Nickname 显示昵称
//   - Avatar 头像 URL
//   - Bio 个人简介
//   - Email 邮箱
//   - Role user 或 admin
//   - Following 关注数，冗余存储
//   - Followers 粉丝数，冗余存储
//   - TechStack 技术栈标签
//   - Focus 关注方向标签
type User struct {
	// GORM 保留字段
	ID        uint           `gorm:"primarykey" json:"id"` // 主键，自增
	CreatedAt time.Time      `json:"created_at"`           // GORM 自动在 INSERT 时填
	UpdatedAt time.Time      `json:"updated_at"`           // GORM 自动在 UPDATE 时填
	DeletedAt gorm.DeletedAt `gorm:"index" json:"-"`       // 软删除标记，有值 = 已删除；json:"-" 永不输出到 API

	// 业务字段
	Username     string `gorm:"size:64;uniqueIndex;not null" json:"username"` // 登录用的用户名，唯一且必填
	PasswordHash string `gorm:"size:255;not null" json:"-"`                   // bcrypt 哈希，json:"-" 防止 API 泄露
	Nickname     string `gorm:"size:64" json:"nickname"`                      // 显示昵称
	Avatar       string `gorm:"size:255" json:"avatar"`                       // 头像 URL
	Bio          string `gorm:"size:500" json:"bio"`                          // 个人简介
	Email        string `gorm:"size:128" json:"email"`                        // 邮箱
	Role         string `gorm:"size:16;default:user" json:"role"`             // 权限角色：user 普通 / admin 管理员
	Identity     string `gorm:"size:128" json:"identity"`                     // 展示头衔，如「全栈开发者 · 技术写作者」，和 Role 不是一回事

	// 统计字段
	Following int `gorm:"default:0" json:"following"` // 关注数，冗余存储
	Followers int `gorm:"default:0" json:"followers"` // 粉丝数，冗余存储

	// 数组类型，用 gorm serializer:json 存成 TEXT 列的 JSON 字符串
	// GORM 写入时自动把 []string 转 JSON，读出时自动反序列化回来
	TechStack []string `gorm:"serializer:json" json:"tech_stack"` // 技术栈标签
	Focus     []string `gorm:"serializer:json" json:"focus"`      // 关注方向标签
}

// TableName 显式告诉 GORM 这个结构体对应哪张表。
func (User) TableName() string {
	return "users"
}

// Validate 是 User 自己的业务校验方法——"我知道自己合不合法"。
func (u *User) Validate() error {
	if u.Username == "" {
		return ErrUsernameEmpty
	}
	if len(u.Username) > 64 {
		return ErrUsernameTooLong
	}
	return nil
}
