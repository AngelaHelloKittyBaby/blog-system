package handler

import (
	"errors"
	"net/http"

	"blog/backend/internal/model"
	"blog/backend/internal/service"
	"blog/backend/pkg/response"

	"github.com/gin-gonic/gin"
)

// ProfileHandler 站长资料接口。
type ProfileHandler struct {
	svc *service.ProfileService
}

func NewProfileHandler(svc *service.ProfileService) *ProfileHandler {
	return &ProfileHandler{svc: svc}
}

// Get 处理 GET /api/profile，返回站长资料。
func (h *ProfileHandler) Get(c *gin.Context) {
	profile, err := h.svc.Get(c.Request.Context())
	if err != nil {
		if errors.Is(err, model.ErrNotFound) {
			response.Fail(c, http.StatusNotFound, response.CodeNotFound, "站长资料不存在")
			return
		}
		response.Fail(c, http.StatusInternalServerError, response.CodeServerError, "查询资料失败")
		return
	}
	response.OK(c, profile)
}
