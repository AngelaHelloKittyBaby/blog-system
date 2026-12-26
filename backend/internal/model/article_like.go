package model

import "time"

// ArticleLike 点赞记录：一个用户对一篇文章的点赞。
//
// 设计要点：
//  1. 联合唯一索引 uniqueIndex:idx_user_article 保证「同一用户对同一篇文章只能点赞一次」，
//     数据库层兜底，即使并发点两次也不会插出两条。
//  2. 没有 DeletedAt 软删除字段：取消点赞是直接 DELETE 这一行（硬删），
//     点赞关系不需要保留历史，硬删让表保持干净、查询更快。
//  3. articles.likes 是冗余计数字段，真正的「谁点了赞」存在这张表里；
//     计数的 +1/-1 和这张表的 INSERT/DELETE 在同一个事务里完成，保证一致。
type ArticleLike struct {
	ID        uint      `gorm:"primarykey" json:"id"`
	CreatedAt time.Time `json:"created_at"`

	UserID    uint `gorm:"index;not null;uniqueIndex:idx_user_article" json:"user_id"`    // 点赞的用户
	ArticleID uint `gorm:"index;not null;uniqueIndex:idx_user_article" json:"article_id"` // 被点赞的文章
}

// TableName 显式指定表名。
func (ArticleLike) TableName() string {
	return "article_likes"
}
