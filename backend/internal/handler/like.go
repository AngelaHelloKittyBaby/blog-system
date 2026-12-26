// Package handler 是 HTTP 处理层，只负责协议相关的事。
package handler

import (
	"errors"
	"net/http"
	"strconv"

	"blog/backend/internal/middleware"
	"blog/backend/internal/model"
	"blog/backend/internal/service"
	"blog/backend/pkg/response"

	"github.com/gin-gonic/gin"
)

// LikeHandler 点赞接口。
type LikeHandler struct {
	svc *service.LikeService
}

// NewLikeHandler 构造函数。
func NewLikeHandler(svc *service.LikeService) *LikeHandler {
	return &LikeHandler{svc: svc}
}

// Toggle 处理 POST /api/articles/:id/like（需登录）。
// 切换点赞：点过则取消，没点过则点赞，返回最新状态 + 计数。
func (h *LikeHandler) Toggle(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		response.Fail(c, http.StatusBadRequest, response.CodeBadRequest, "文章 ID 不合法")
		return
	}
	// 路由已挂 AuthRequired，uid 必不为 0
	uid := middleware.CurrentUserID(c)
	resp, err := h.svc.Toggle(c.Request.Context(), uid, uint(id))
	if err != nil {
		if errors.Is(err, model.ErrNotFound) {
			response.Fail(c, http.StatusNotFound, response.CodeNotFound, "文章不存在")
			return
		}
		response.Fail(c, http.StatusInternalServerError, response.CodeServerError, "点赞失败")
		return
	}
	response.OK(c, resp)
}
