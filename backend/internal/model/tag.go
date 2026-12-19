package model

import "time"

// Tag 对应标签表 tags。
// 和 Category 的区别：分类是「单选」（一篇文章属于一个分类），
// 标签是「多选」（一篇文章可以打多个标签）。
type Tag struct {
	ID        uint      `gorm:"primarykey" json:"id"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`

	// Name 标签名，例如「Gin」「并发」
	Name string `gorm:"size:64;uniqueIndex;not null" json:"name"`
	// Slug 标签的 URL 标识，例如 gin / concurrency
	Slug string `gorm:"size:64;uniqueIndex;not null" json:"slug"`
}

func (Tag) TableName() string {
	return "tags"
}

// ArticleTag 是文章和标签的「中间表」。
// 它本身没有业务含义，只记录两件事：哪篇文章(ArticleID) 用了哪个标签(TagID)。
//
// 为什么要显式定义这张表，而不是让 GORM 偷偷建？
// 1. 显式定义后 TableName 可控，迁移时也看得见
// 2. 以后想加字段（比如"标签权重"）直接在这里加
// 3. 联合主键可以防止同一篇文章重复绑定同一个标签
type ArticleTag struct {
	// 两个字段共同组成联合主键
	// 含义：同一对 (文章, 标签) 在表里只能出现一次
	ArticleID uint `gorm:"primaryKey" json:"article_id"`
	TagID     uint `gorm:"primaryKey" json:"tag_id"`
}

func (ArticleTag) TableName() string {
	return "article_tags"
}
