package dto

import (
	"time"

	"blog/backend/internal/model"
)

// CreateMessageReq 发表留言的请求体（需登录）。
//   - content 必填，最长 1000 字（binding 层先拦一道超长）
//   - parent_id 可选：不传 / nil = 顶级留言；传值 = 回复该留言
//     （service 层会进一步校验：只能回复顶级留言）
type CreateMessageReq struct {
	Content      string `json:"content" binding:"required,max=1000"`
	ParentID     *uint  `json:"parent_id"`
	TargetUserID uint   `json:"target_user_id"` // 顶级留言必填：这条留言是给谁的；回复会继承父留言，可忽略
}

// MessageAuthor 留言里展示的作者精简信息（只取 id / 昵称 / 头像，不暴露敏感字段）。
type MessageAuthor struct {
	ID       uint   `json:"id"`
	Nickname string `json:"nickname"`
	Avatar   string `json:"avatar"`
}

// MessageItem 留言列表项。
// 后端返回「平铺列表」（每条都带 parent_id），前端用 toCommentTree 组两级树
// （parent_id 为 nil 的是顶级，其余挂到对应父留言的 replies 下）——和评论完全同构。
type MessageItem struct {
	ID           uint          `json:"id"`
	Content      string        `json:"content"`
	ParentID     *uint         `json:"parent_id"`      // nil = 顶级留言；有值 = 回复
	TargetUserID uint          `json:"target_user_id"` // 这条留言的接收人（给谁留言）
	CreatedAt    time.Time     `json:"created_at"`
	Author       MessageAuthor `json:"author"`
}

// NewMessageItem 把 model.Message 转成响应 DTO，集中做字段映射。
func NewMessageItem(m *model.Message) MessageItem {
	return MessageItem{
		ID:           m.ID,
		Content:      m.Content,
		ParentID:     m.ParentID,
		TargetUserID: m.TargetUserID,
		CreatedAt:    m.CreatedAt,
		Author: MessageAuthor{
			ID:       m.Author.ID,
			Nickname: m.Author.Nickname,
			Avatar:   m.Author.Avatar,
		},
	}
}
