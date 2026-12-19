// Package handler 是 HTTP 处理层，只负责协议相关的事。
package handler

import (
	"errors"
	"net/http"
	"strconv"

	"blog/backend/internal/model"
	"blog/backend/internal/service"
	"blog/backend/pkg/response"

	"github.com/gin-gonic/gin"
)

// ArticleHandler 持有 service 依赖。
type ArticleHandler struct {
	svc *service.ArticleService
}

// NewArticleHandler 构造函数。
func NewArticleHandler(svc *service.ArticleService) *ArticleHandler {
	return &ArticleHandler{svc: svc}
}

// List 处理 GET /api/articles?page=1&size=10&category=go-lang
func (h *ArticleHandler) List(c *gin.Context) {
	// c.Query 取 URL query 参数，取不到返回空字符串
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	size, _ := strconv.Atoi(c.DefaultQuery("size", "10"))
	category := c.Query("category")

	// c.Request.Context() 把请求生命周期传给下层（客户端断开可取消 SQL）
	result, err := h.svc.List(c.Request.Context(), page, size, category)
	if err != nil {
		response.Fail(c, http.StatusInternalServerError, response.CodeServerError, "查询文章失败")
		return
	}
	response.OK(c, result)
}

// Detail 处理 GET /api/articles/:id
func (h *ArticleHandler) Detail(c *gin.Context) {
	// c.Param 取路径参数，例如 /api/articles/3 里的 "3"
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		response.Fail(c, http.StatusBadRequest, response.CodeBadRequest, "文章 ID 不合法")
		return
	}

	article, err := h.svc.Detail(c.Request.Context(), uint(id))
	if err != nil {
		// 按领域错误类型映射 HTTP 状态码——这就是当初集中定义 errors 的回报
		if errors.Is(err, model.ErrNotFound) {
			response.Fail(c, http.StatusNotFound, response.CodeNotFound, "文章不存在")
			return
		}
		response.Fail(c, http.StatusInternalServerError, response.CodeServerError, "查询文章失败")
		return
	}
	response.OK(c, article)
}
