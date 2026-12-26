package dto

import (
	"time"

	"blog/backend/internal/model"
)

// CreateCommentReq 发表评论的请求体（需登录）。
//   - content 必填，最长 1000 字（binding 层先拦一道超长）
//   - parent_id 可选：不传 / nil = 顶级评论；传值 = 回复该评论
//     （service 层会进一步校验：只能回复顶级评论，且必须同属一篇文章）
type CreateCommentReq struct {
	Content  string `json:"content" binding:"required,max=1000"`
	ParentID *uint  `json:"parent_id"`
}

// CommentAuthor 评论里展示的作者精简信息。
// 只取 id / 昵称 / 头像，不暴露邮箱、密码哈希等敏感字段。
type CommentAuthor struct {
	ID       uint   `json:"id"`
	Nickname string `json:"nickname"`
	Avatar   string `json:"avatar"`
}

// CommentItem 评论列表项。
// 后端返回「平铺列表」（每条都带 parent_id），前端拿到后自己组两级树
// （parent_id 为 nil 的是顶级，其余挂到对应父评论的 replies 下）。
// 这样后端不用递归，简单可靠；前端组树逻辑也不复杂。
type CommentItem struct {
	ID        uint          `json:"id"`
	Content   string        `json:"content"`
	ParentID  *uint         `json:"parent_id"` // nil = 顶级评论；有值 = 回复
	CreatedAt time.Time     `json:"created_at"`
	Author    CommentAuthor `json:"author"`
}

// NewCommentItem 把 model.Comment 转成响应 DTO。
// 集中做字段映射，避免 handler / service 各写一遍。
func NewCommentItem(c *model.Comment) CommentItem {
	return CommentItem{
		ID:        c.ID,
		Content:   c.Content,
		ParentID:  c.ParentID,
		CreatedAt: c.CreatedAt,
		Author: CommentAuthor{
			ID:       c.Author.ID,
			Nickname: c.Author.Nickname,
			Avatar:   c.Author.Avatar,
		},
	}
}
