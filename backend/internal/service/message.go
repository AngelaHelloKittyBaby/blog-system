package service

import (
	"context"
	"errors"
	"strings"

	"blog/backend/internal/dto"
	"blog/backend/internal/model"
	"blog/backend/internal/repository"
)

// MessageService 留言板业务层。
// 只编排 messageRepo（留言自身），负责：参数约束、父留言合法性、权限判断、事务级联删除。
// 不 import gin，不知道 HTTP 的存在。
type MessageService struct {
	messageRepo repository.MessageRepository
}

// NewMessageService 构造函数，依赖注入 messageRepo。
func NewMessageService(messageRepo repository.MessageRepository) *MessageService {
	return &MessageService{messageRepo: messageRepo}
}

// List 查留言，转成响应 DTO 返回（公开接口）。targetUserID 为 nil 查全部，否则只查给该用户的。
func (s *MessageService) List(ctx context.Context, targetUserID *uint) ([]dto.MessageItem, error) {
	messages, err := s.messageRepo.List(ctx, targetUserID)
	if err != nil {
		return nil, err
	}
	items := make([]dto.MessageItem, 0, len(messages))
	for i := range messages {
		items = append(items, dto.NewMessageItem(&messages[i]))
	}
	return items, nil
}

// Create 发表留言（或回复）。校验顺序：
//  1. 父留言合法（若有）：必须存在、必须是顶级（限制两级）；回复记下父留言以便继承接收人
//  2. 接收人：顶级留言必须指定 target_user_id（给谁留言）；回复自动继承父留言的接收人
//  3. 内容校验（trim 后非空 + 不超长）
//  4. 落库 → 回查（带作者）返回
func (s *MessageService) Create(ctx context.Context, authorID uint, req dto.CreateMessageReq) (*dto.MessageItem, error) {
	// 1. 回复场景：校验父留言，并记下它（回复的接收人要继承它）
	var parent *model.Message
	if req.ParentID != nil {
		p, err := s.messageRepo.GetByID(ctx, *req.ParentID)
		if err != nil {
			if errors.Is(err, model.ErrNotFound) {
				return nil, model.ErrMessageParentNotFound // 父留言不存在（含已被软删）
			}
			return nil, err
		}
		if p.ParentID != nil {
			return nil, model.ErrMessageParentNotTop // 只能回复顶级留言，保证最多两级
		}
		parent = p
	}

	// 2. 确定接收人：回复继承父留言的 target_user_id；顶级留言必须由前端指定
	targetUserID := req.TargetUserID
	if parent != nil {
		targetUserID = parent.TargetUserID
	} else if targetUserID == 0 {
		return nil, model.ErrMessageTargetRequired // 没指定给谁留言
	}

	// 3. 组装留言。TrimSpace 去掉首尾空白——纯空格 trim 后为空，会被 Validate 拦下。
	message := &model.Message{
		AuthorID:     authorID,
		TargetUserID: targetUserID,
		ParentID:     req.ParentID,
		Content:      strings.TrimSpace(req.Content),
	}
	if err := message.Validate(); err != nil {
		return nil, err
	}

	// 3. 落库
	if err := s.messageRepo.Create(ctx, message); err != nil {
		return nil, err
	}

	// 4. 回查一次（Preload 了 Author），保证返回结构和列表接口一致
	saved, err := s.messageRepo.GetByID(ctx, message.ID)
	if err != nil {
		return nil, err
	}
	item := dto.NewMessageItem(saved)
	return &item, nil
}

// Delete 删除留言。
// 权限：作者本人 或 admin。其他用户 → ErrForbidden（403）。
// 删除顶级留言会连带软删它的所有直接回复（repository 事务里处理）。
func (s *MessageService) Delete(ctx context.Context, messageID, operatorID uint, isAdmin bool) error {
	// 1. 存在性
	message, err := s.messageRepo.GetByID(ctx, messageID)
	if err != nil {
		return err // 不存在 → model.ErrNotFound → 404
	}
	// 2. 越权：不是作者本人，也不是 admin → 禁止
	if message.AuthorID != operatorID && !isAdmin {
		return model.ErrForbidden
	}
	// 3. 事务软删（含直接子回复）
	return s.messageRepo.DeleteWithReplies(ctx, messageID)
}
