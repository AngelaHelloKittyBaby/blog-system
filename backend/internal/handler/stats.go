package handler

import (
	"net/http"

	"blog/backend/internal/service"
	"blog/backend/pkg/response"

	"github.com/gin-gonic/gin"
)

// StatsHandler 统计相关接口。
type StatsHandler struct {
	articleSvc *service.ArticleService
}

func NewStatsHandler(articleSvc *service.ArticleService) *StatsHandler {
	return &StatsHandler{articleSvc: articleSvc}
}

// Site 处理 GET /api/stats，返回全站统计（文章数、总阅读、总点赞）。
func (h *StatsHandler) Site(c *gin.Context) {
	stats, err := h.articleSvc.SiteStats(c.Request.Context())
	if err != nil {
		response.Fail(c, http.StatusInternalServerError, response.CodeServerError, "查询统计失败")
		return
	}
	response.OK(c, stats)
}
