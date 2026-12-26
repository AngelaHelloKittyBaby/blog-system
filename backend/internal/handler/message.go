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

// MessageHandler 留言板相关 HTTP 入口。
type MessageHandler struct {
	svc *service.MessageService
}

// NewMessageHandler 构造函数，注入 service。
func NewMessageHandler(svc *service.MessageService) *MessageHandler {
	return &MessageHandler{svc: svc}
}

// mapMessageError 把留言 service 返回的领域错误映射成 HTTP 响应。
func (h *MessageHandler) mapMessageError(c *gin.Context, err error, fallbackMsg string) {
	switch {
	case errors.Is(err, model.ErrNotFound):
		response.Fail(c, http.StatusNotFound, response.CodeNotFound, "留言不存在")
	case errors.Is(err, model.ErrForbidden):
		response.Fail(c, http.StatusForbidden, response.CodeForbidden, "无权限操作该留言")
	case errors.Is(err, model.ErrMessageContentEmpty),
		errors.Is(err, model.ErrMessageTooLong),
		errors.Is(err, model.ErrMessageParentNotFound),
		errors.Is(err, model.ErrMessageParentNotTop),
		errors.Is(err, model.ErrMessageTargetRequired):
		// 业务校验失败：把具体错误信息透传给前端展示
		response.Fail(c, http.StatusBadRequest, response.CodeBadRequest, err.Error())
	default:
		response.Fail(c, http.StatusInternalServerError, response.CodeServerError, fallbackMsg)
	}
}

// List 处理 GET /api/messages —— 公开，查留言列表。
// 带 ?user_id=X 时只查「给用户 X」的留言（个人资料页的留言板）；不带则查全部。
// 任何人（含未登录）都能看留言；返回平铺列表，前端自己组两级树。
func (h *MessageHandler) List(c *gin.Context) {
	var targetUserID *uint
	if raw := c.Query("user_id"); raw != "" {
		if id, err := strconv.ParseUint(raw, 10, 64); err == nil && id > 0 {
			u := uint(id)
			targetUserID = &u
		}
	}
	items, err := h.svc.List(c.Request.Context(), targetUserID)
	if err != nil {
		response.Fail(c, http.StatusInternalServerError, response.CodeServerError, "查询留言失败")
		return
	}
	response.OK(c, items)
}

// Create 处理 POST /api/messages —— 需登录，发表留言（或回复某条留言）。
// 路由层已挂 AuthRequired，能进到这里说明已登录；从 context 取 uid 作为作者。
func (h *MessageHandler) Create(c *gin.Context) {
	var req dto.CreateMessageReq
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Fail(c, http.StatusBadRequest, response.CodeBadRequest, "请求参数不合法")
		return
	}
	uid := middleware.CurrentUserID(c)
	item, err := h.svc.Create(c.Request.Context(), uid, req)
	if err != nil {
		h.mapMessageError(c, err, "发表留言失败")
		return
	}
	response.OK(c, item)
}

// Delete 处理 DELETE /api/messages/:id —— 需登录，作者本人或 admin 可删。
// 删除顶级留言会连带软删其回复（service 里调用事务）。
func (h *MessageHandler) Delete(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		response.Fail(c, http.StatusBadRequest, response.CodeBadRequest, "留言 ID 不合法")
		return
	}
	uid := middleware.CurrentUserID(c)
	isAdmin := middleware.CurrentUserIsAdmin(c)
	if err := h.svc.Delete(c.Request.Context(), uint(id), uid, isAdmin); err != nil {
		h.mapMessageError(c, err, "删除留言失败")
		return
	}
	response.OK(c, nil)
}
