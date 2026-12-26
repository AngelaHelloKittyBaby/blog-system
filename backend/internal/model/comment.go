package model

import (
	"time"

	"gorm.io/gorm"
)

// Comment 文章评论。
//
// 设计要点：
//  1. 一篇文章可以有多条评论（ArticleID），一个用户可以发多条（AuthorID）
//  2. ParentID 用指针类型：nil 表示顶级评论；有值表示「回复」某条评论。
//     service 层会限制只能回复顶级评论（parent.ParentID 必须为 nil），
//     这样展示时最多两级（顶级 + 回复），前端不用处理无限嵌套。
//  3. 软删除：删评论只写 deleted_at，不物理删行。作者信息通过 Author 关联带出，
//     列表查询时 Preload("Author") 就能拿到昵称头像，不用再查一次 users 表。
type Comment struct {
	// GORM 保留字段：主键 + 时间戳 + 软删除标记
	ID        uint           `gorm:"primarykey" json:"id"`
	CreatedAt time.Time      `json:"created_at"` // 评论发表时间，列表按它正序排列
	UpdatedAt time.Time      `json:"updated_at"`
	DeletedAt gorm.DeletedAt `gorm:"index" json:"-"` // 软删除，json:"-" 永不输出

	// 归属：这条评论属于哪篇文章、谁发的
	ArticleID uint    `gorm:"index;not null" json:"article_id"`
	Article   Article `gorm:"foreignKey:ArticleID" json:"-"` // 关联文章，但不序列化（避免把整篇文章塞进评论响应）

	AuthorID uint `gorm:"index;not null" json:"author_id"`
	Author   User `gorm:"foreignKey:AuthorID" json:"author"` // 评论要展示作者昵称头像，Preload 带出

	// ParentID 为 nil = 顶级评论；有值 = 回复该 id 的评论
	ParentID *uint `gorm:"index" json:"parent_id"`
	// Content 用 TEXT：评论可能较长，VARCHAR 默认长度不够
	Content string `gorm:"type:text;not null" json:"content"`
}

// TableName 显式指定表名。
func (Comment) TableName() string {
	return "comments"
}

// Validate 评论自身的数据完整性校验（标题/长度）。
// 注意：这里不校验「能不能发」（那是权限，归 service/handler），只校验数据本身合不合法。
func (c *Comment) Validate() error {
	if c.Content == "" {
		return ErrCommentContentEmpty
	}
	if len(c.Content) > 1000 {
		return ErrCommentTooLong
	}
	return nil
}
