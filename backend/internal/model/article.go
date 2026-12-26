package model

import (
	"time"

	"gorm.io/gorm"
)

// Article 对应文章表 articles，是整个博客的核心实体。
//
// 设计要点：
// 1. 一篇文章属于一个分类（CategoryID）和一个作者（AuthorID）
// 2. 一篇文章可以有多个标签（Tags，多对多）
// 3. Status 区分草稿和已发布，草稿只有作者自己看得到
// 4. Views / Likes 是「冗余计数字段」——读多写少，直接用数字存比每次 COUNT 快
type Article struct {
	ID        uint           `gorm:"primarykey" json:"id"`
	CreatedAt time.Time      `json:"created_at"`
	UpdatedAt time.Time      `json:"updated_at"`
	DeletedAt gorm.DeletedAt `gorm:"index" json:"-"`

	// 正文内容
	Title   string `gorm:"size:200;not null" json:"title"`
	Slug    string `gorm:"size:200;uniqueIndex" json:"slug"`
	Summary string `gorm:"size:500" json:"summary"`
	// type:longtext 对应 MySQL 的 LONGTEXT，能存超长 Markdown 正文（默认 VARCHAR 只有 64KB）
	Content string `gorm:"type:longtext" json:"content"`
	// cover 用 TEXT 而非 size:255：封面可能是很长的外链（带签名/参数）或 data:image base64，
	// 255 字节装不下会触发 Error 1406 "Data too long for column 'cover'"。
	Cover string `gorm:"type:text" json:"cover"`

	// 归属关系：每篇文章必须属于一个分类和一个作者
	// index 让「按分类查文章」「按作者查文章」都走索引，比全表扫描快
	CategoryID uint     `gorm:"index;not null" json:"category_id"`
	Category   Category `gorm:"foreignKey:CategoryID" json:"category"`

	AuthorID uint `gorm:"index;not null" json:"author_id"`
	Author   User `gorm:"foreignKey:AuthorID" json:"author"`

	// 多对多：一篇文章多个标签，标签通过 article_tags 中间表关联
	// GORM 会借助 ArticleTag 结构体的定义来读写这张中间表
	Tags []Tag `gorm:"many2many:article_tags" json:"tags"`

	// 状态与展示控制
	Status         string `gorm:"size:16;default:draft;index" json:"status"` // draft 草稿 / published 已发布
	Pinned         bool   `gorm:"default:false" json:"pinned"`               // 是否置顶
	ReadingMinutes int    `gorm:"default:1" json:"reading_minutes"`          // 预计阅读时长

	// 统计字段，冗余存储，避免每次按文章 COUNT
	Views int `gorm:"default:0" json:"views"`
	Likes int `gorm:"default:0" json:"likes"`

	// PublishedAt 用指针类型，因为草稿还没有发布时间，此时为 nil
	// 用 index 让「按发布时间倒序」的列表查询走索引
	PublishedAt *time.Time `gorm:"index" json:"published_at"`
}

// TableName 显式指定表名。
func (Article) TableName() string {
	return "articles"
}

// IsPublished 判断文章是否已发布。
// 这是「对象自己的行为」——调用方不用关心 Status 字符串到底叫什么。
func (a *Article) IsPublished() bool {
	return a.Status == "published"
}

// Validate 校验文章是否满足发布条件。
// 注意：这里校验的是「数据完整性」，不是权限——权限在 service 层判断。
// 标题和正文是文章的最低要求，没有就无法发布。
func (a *Article) Validate() error {
	if a.Title == "" {
		return ErrArticleTitleEmpty
	}
	if a.Content == "" {
		return ErrArticleContentEmpty
	}
	if a.CategoryID == 0 {
		return ErrArticleCategoryRequired
	}
	return nil
}

// Publish 把文章置为发布状态，并记录发布时间。
// 这个方法把「发布」这个业务动作收敛到模型里，
// service 层只需要调 a.Publish()，不用记得"要改两个字段"。
func (a *Article) Publish() {
	// 只有第一次发布才设置时间，避免重复发布把时间刷新
	if a.PublishedAt == nil {
		now := time.Now()
		a.PublishedAt = &now
	}
	a.Status = "published"
}

// Unpublish 把已发布文章退回草稿：清空状态和发布时间。
// 和 Publish 对称，把「取消发布」这个业务动作收敛在模型里。
func (a *Article) Unpublish() {
	a.Status = "draft"
	a.PublishedAt = nil
}
