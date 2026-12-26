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

// SaveHandler 收藏接口。
type SaveHandler struct {
	svc *service.SaveService
}

// NewSaveHandler 构造函数。
func NewSaveHandler(svc *service.SaveService) *SaveHandler {
	return &SaveHandler{svc: svc}
}

// Toggle 处理 POST /api/articles/:id/save（需登录）。
// 切换收藏：收藏过则取消，没收藏过则收藏。
func (h *SaveHandler) Toggle(c *gin.Context) {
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
		response.Fail(c, http.StatusInternalServerError, response.CodeServerError, "收藏失败")
		return
	}
	response.OK(c, resp)
}
