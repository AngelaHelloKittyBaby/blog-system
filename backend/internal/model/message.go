package model

import (
	"time"

	"gorm.io/gorm"
)

// Message 留言板留言。
//
// 设计基本镜像 Comment，但去掉了 ArticleID——留言不归属任何文章，而是归属于「某个用户」（接收人）。
// 留言板从「全站公共板」改成「给某人留言」：每条留言都有 target_user_id，表示是给谁的。
//  1. ParentID 用指针：nil = 顶级留言；有值 = 回复某条留言。
//     service 层限制只能回复顶级留言（parent.ParentID 必须为 nil），保证最多两级，
//     前端拿到平铺列表后用 toCommentTree 组树即可（留言和评论结构一致，直接复用）。
//  2. 软删除：删留言只写 deleted_at；删顶级留言会连带软删其回复（repository 事务）。
//  3. 作者信息通过 Author 关联带出，列表 Preload("Author") 一次拿全，避免 N+1。
type Message struct {
	// GORM 保留字段：主键 + 时间戳 + 软删除标记
	ID        uint           `gorm:"primarykey" json:"id"`
	CreatedAt time.Time      `json:"created_at"` // 留言发表时间
	UpdatedAt time.Time      `json:"updated_at"`
	DeletedAt gorm.DeletedAt `gorm:"index" json:"-"` // 软删除，json:"-" 永不输出

	// 归属：这条留言是谁发的（留言不归属文章）
	AuthorID uint `gorm:"index;not null" json:"author_id"`
	Author   User `gorm:"foreignKey:AuthorID" json:"author"` // Preload 带出昵称头像

	// 接收人：这条留言是给谁的。顶级留言必须带 target_user_id；
	// 回复由 service 自动继承父留言的接收人，保证同一条讨论串都在同一个人的留言板上。
	TargetUserID uint `gorm:"index;not null" json:"target_user_id"`

	// ParentID 为 nil = 顶级留言；有值 = 回复该 id 的留言
	ParentID *uint `gorm:"index" json:"parent_id"`
	// Content 用 TEXT：留言可能较长
	Content string `gorm:"type:text;not null" json:"content"`
}

// TableName 显式指定表名。
func (Message) TableName() string {
	return "messages"
}

// Validate 留言自身的数据完整性校验（非空 + 长度）。
// 权限判断（能不能发/能不能删）归 service/handler，这里只校验数据本身。
func (m *Message) Validate() error {
	if m.Content == "" {
		return ErrMessageContentEmpty
	}
	if len(m.Content) > 1000 {
		return ErrMessageTooLong
	}
	return nil
}
