package handler

import (
	"net/http"

	"blog/backend/internal/service"
	"blog/backend/pkg/response"

	"github.com/gin-gonic/gin"
)

// TagHandler 标签相关接口。
type TagHandler struct {
	svc *service.TagService
}

func NewTagHandler(svc *service.TagService) *TagHandler {
	return &TagHandler{svc: svc}
}

// List 处理 GET /api/tags，返回标签列表（带文章数，按热度倒序）。
func (h *TagHandler) List(c *gin.Context) {
	list, err := h.svc.List(c.Request.Context())
	if err != nil {
		response.Fail(c, http.StatusInternalServerError, response.CodeServerError, "查询标签失败")
		return
	}
	response.OK(c, list)
}
