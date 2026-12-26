package handler

import (
	"errors"
	"net/http"
	"strconv"

	"blog/backend/internal/dto"
	"blog/backend/internal/middleware"
	"blog/backend/internal/model"
	"blog/backend/pkg/response"
	"blog/backend/internal/service"

	"github.com/gin-gonic/gin"
)

// CommentHandler 评论相关 HTTP 入口。
type CommentHandler struct {
	svc *service.CommentService
}

// NewCommentHandler 构造函数，注入 service。
func NewCommentHandler(svc *service.CommentService) *CommentHandler {
	return &CommentHandler{svc: svc}
}

// mapCommentError 把评论 service 返回的领域错误映射成 HTTP 响应。
// 抽成私有方法：Create 和 Delete 都要做错误映射，避免复制粘贴同一段 switch。
func (h *CommentHandler) mapCommentError(c *gin.Context, err error, fallbackMsg string) {
	switch {
	case errors.Is(err, model.ErrNotFound):
		response.Fail(c, http.StatusNotFound, response.CodeNotFound, "评论不存在")
	case errors.Is(err, model.ErrForbidden):
		response.Fail(c, http.StatusForbidden, response.CodeForbidden, "无权限操作该评论")
	case errors.Is(err, model.ErrCommentContentEmpty),
		errors.Is(err, model.ErrCommentTooLong),
		errors.Is(err, model.ErrCommentParentNotFound),
		errors.Is(err, model.ErrCommentParentMismatch),
		errors.Is(err, model.ErrCommentParentNotTop):
		// 业务校验失败：把具体错误信息透传给前端展示
		response.Fail(c, http.StatusBadRequest, response.CodeBadRequest, err.Error())
	default:
		response.Fail(c, http.StatusInternalServerError, response.CodeServerError, fallbackMsg)
	}
}

// List 处理 GET /api/articles/:id/comments —— 公开，查某文章的评论列表。
// 任何人（含未登录）都能看评论；返回平铺列表，前端自己组两级树。
func (h *CommentHandler) List(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		response.Fail(c, http.StatusBadRequest, response.CodeBadRequest, "文章 ID 不合法")
		return
	}
	items, err := h.svc.ListByArticle(c.Request.Context(), uint(id))
	if err != nil {
		response.Fail(c, http.StatusInternalServerError, response.CodeServerError, "查询评论失败")
		return
	}
	response.OK(c, items)
}

// Create 处理 POST /api/articles/:id/comments —— 需登录，发表评论（或回复某条评论）。
// 路由层已挂 AuthRequired，能进到这里说明已登录；从 context 取 uid 作为作者。
func (h *CommentHandler) Create(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		response.Fail(c, http.StatusBadRequest, response.CodeBadRequest, "文章 ID 不合法")
		return
	}
	var req dto.CreateCommentReq
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Fail(c, http.StatusBadRequest, response.CodeBadRequest, "请求参数不合法")
		return
	}
	uid := middleware.CurrentUserID(c)
	item, err := h.svc.Create(c.Request.Context(), uint(id), uid, req)
	if err != nil {
		h.mapCommentError(c, err, "发表评论失败")
		return
	}
	response.OK(c, item)
}

// Delete 处理 DELETE /api/comments/:id —— 需登录，作者本人或 admin 可删。
// 删除顶级评论会连带软删其回复（service 里调用事务）。
func (h *CommentHandler) Delete(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		response.Fail(c, http.StatusBadRequest, response.CodeBadRequest, "评论 ID 不合法")
		return
	}
	uid := middleware.CurrentUserID(c)
	isAdmin := middleware.CurrentUserIsAdmin(c)
	if err := h.svc.Delete(c.Request.Context(), uint(id), uid, isAdmin); err != nil {
		h.mapCommentError(c, err, "删除评论失败")
		return
	}
	response.OK(c, nil)
}
