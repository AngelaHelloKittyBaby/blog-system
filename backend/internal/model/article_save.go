package model

import "time"

// ArticleSave 收藏记录：一个用户收藏一篇文章。
//
// 和点赞对称：联合唯一索引保证不重复收藏，取消收藏硬删（不保留历史）。
// 注意：收藏不在 articles 上维护冗余计数（卡片/详情不展示收藏数），
// 所以 ToggleSave 只需维护这张关系表，比点赞少一步计数更新。
type ArticleSave struct {
	ID        uint      `gorm:"primarykey" json:"id"`
	CreatedAt time.Time `json:"created_at"`

	UserID    uint `gorm:"index;not null;uniqueIndex:idx_save_user_article" json:"user_id"`    // 收藏的用户
	ArticleID uint `gorm:"index;not null;uniqueIndex:idx_save_user_article" json:"article_id"` // 被收藏的文章
}

// TableName 显式指定表名。
func (ArticleSave) TableName() string {
	return "article_saves"
}
