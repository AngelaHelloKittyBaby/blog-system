package service

import (
	"context"
	"errors"
	"strings"

	"blog/backend/internal/cache"
	"blog/backend/internal/dto"
	"blog/backend/internal/model"
	"blog/backend/internal/repository"
)

// CommentService 评论业务层。
// 编排 commentRepo（评论自身）+ articleRepo（校验文章存在），
// 负责：参数约束、父评论合法性、权限判断、事务级联删除。
// 和 ArticleService 一样，不 import gin，不知道 HTTP 的存在。
type CommentService struct {
	cache       cache.Cache
	commentRepo repository.CommentRepository
	articleRepo repository.ArticleRepository // 发评论前确认文章存在
}

// NewCommentService 构造函数，依赖注入两个 repository。
func NewCommentService(commentRepo repository.CommentRepository, articleRepo repository.ArticleRepository, caches ...cache.Cache) *CommentService {
	s := &CommentService{commentRepo: commentRepo, articleRepo: articleRepo}
	if len(caches) > 0 {
		s.cache = caches[0]
	}
	return s
}

// ListByArticle 查某文章的全部评论，转成响应 DTO 返回。
// 文章不存在时返回空列表（不报错）——公开接口，404 由文章详情接口负责。
func (s *CommentService) ListByArticle(ctx context.Context, articleID uint) ([]dto.CommentItem, error) {
	comments, err := s.commentRepo.ListByArticle(ctx, articleID)
	if err != nil {
		return nil, err
	}
	items := make([]dto.CommentItem, 0, len(comments))
	for i := range comments {
		items = append(items, dto.NewCommentItem(&comments[i]))
	}
	return items, nil
}

// Create 发表评论。校验顺序：
//  1. 文章存在（否则评论没地方挂）
//  2. 父评论合法（若有）：必须存在、必须同文章、必须是顶级（限制两级）
//  3. 内容校验（trim 后非空 + 不超长）
//  4. 落库 → 回查（带作者）返回
func (s *CommentService) Create(ctx context.Context, articleID, authorID uint, req dto.CreateCommentReq) (*dto.CommentItem, error) {
	// 1. 文章必须存在。GetByID 查不到返回 model.ErrNotFound，直接透传给 handler 映射 404。
	if _, err := s.articleRepo.GetByID(ctx, articleID); err != nil {
		return nil, err
	}

	// 2. 回复场景：校验父评论
	if req.ParentID != nil {
		parent, err := s.commentRepo.GetByID(ctx, *req.ParentID)
		if err != nil {
			// 父评论不存在（含已被软删）→ 给业务方更明确的错误
			if errors.Is(err, model.ErrNotFound) {
				return nil, model.ErrCommentParentNotFound
			}
			return nil, err
		}
		if parent.ArticleID != articleID {
			return nil, model.ErrCommentParentMismatch // 不能回复别的文章的评论
		}
		if parent.ParentID != nil {
			return nil, model.ErrCommentParentNotTop // 只能回复顶级评论，保证最多两级
		}
	}

	// 3. 组装评论。TrimSpace 去掉首尾空白——纯空格评论 trim 后为空，会被 Validate 拦下。
	comment := &model.Comment{
		ArticleID: articleID,
		AuthorID:  authorID,
		ParentID:  req.ParentID,
		Content:   strings.TrimSpace(req.Content),
	}
	if err := comment.Validate(); err != nil {
		return nil, err
	}

	// 4. 落库
	if err := s.commentRepo.Create(ctx, comment); err != nil {
		return nil, err
	}
	if s.cache != nil {
		s.cache.Del(ctx, cache.KeyStatsSite, cache.KeyProfile)
	}

	// 5. 回查一次（Preload 了 Author），保证返回结构和列表接口一致
	saved, err := s.commentRepo.GetByID(ctx, comment.ID)
	if err != nil {
		return nil, err
	}
	item := dto.NewCommentItem(saved)
	return &item, nil
}

// Delete 删除评论。
// 权限：作者本人 或 admin。其他用户 → ErrForbidden（403）。
// 删除顶级评论会连带软删它的所有直接回复（repository 事务里处理）。
func (s *CommentService) Delete(ctx context.Context, commentID, operatorID uint, isAdmin bool) error {
	// 1. 评论存在性
	comment, err := s.commentRepo.GetByID(ctx, commentID)
	if err != nil {
		return err // 不存在 → model.ErrNotFound → 404
	}
	// 2. 越权：不是作者本人，也不是 admin → 禁止
	if comment.AuthorID != operatorID && !isAdmin {
		return model.ErrForbidden
	}
	// 3. 事务软删（含直接子回复）
	return s.commentRepo.DeleteWithReplies(ctx, commentID)
}
