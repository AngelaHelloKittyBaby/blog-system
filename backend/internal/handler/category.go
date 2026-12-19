package handler

import (
	"net/http"

	"blog/backend/internal/service"
	"blog/backend/pkg/response"

	"github.com/gin-gonic/gin"
)

// CategoryHandler 分类相关接口。
type CategoryHandler struct {
	svc *service.CategoryService
}

func NewCategoryHandler(svc *service.CategoryService) *CategoryHandler {
	return &CategoryHandler{svc: svc}
}

// List 处理 GET /api/categories，返回分类列表（带每类文章数）。
func (h *CategoryHandler) List(c *gin.Context) {
	list, err := h.svc.List(c.Request.Context())
	if err != nil {
		response.Fail(c, http.StatusInternalServerError, response.CodeServerError, "查询分类失败")
		return
	}
	response.OK(c, list)
}
