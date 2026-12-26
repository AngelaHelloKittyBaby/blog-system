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

// AuthorHandler 作者相关接口。
// 同时持有作者 service 和文章 service，因为「作者的文章」要复用文章查询。
type AuthorHandler struct {
	svc        *service.AuthorService
	articleSvc *service.ArticleService
}

func NewAuthorHandler(svc *service.AuthorService, articleSvc *service.ArticleService) *AuthorHandler {
	return &AuthorHandler{svc: svc, articleSvc: articleSvc}
}

// List 处理 GET /api/authors，返回作者列表。
func (h *AuthorHandler) List(c *gin.Context) {
	list, err := h.svc.List(c.Request.Context())
	if err != nil {
		response.Fail(c, http.StatusInternalServerError, response.CodeServerError, "查询作者失败")
		return
	}
	response.OK(c, list)
}

// Detail 处理 GET /api/authors/:id，返回作者详情。
func (h *AuthorHandler) Detail(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		response.Fail(c, http.StatusBadRequest, response.CodeBadRequest, "作者 ID 不合法")
		return
	}

	author, err := h.svc.Detail(c.Request.Context(), uint(id))
	if err != nil {
		if errors.Is(err, model.ErrNotFound) {
			response.Fail(c, http.StatusNotFound, response.CodeNotFound, "作者不存在")
			return
		}
		response.Fail(c, http.StatusInternalServerError, response.CodeServerError, "查询作者失败")
		return
	}
	response.OK(c, author)
}

// Articles 处理 GET /api/authors/:id/articles?page=1&size=10
// 复用文章 service 的 ListByAuthor，不重复写查询逻辑。
func (h *AuthorHandler) Articles(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		response.Fail(c, http.StatusBadRequest, response.CodeBadRequest, "作者 ID 不合法")
		return
	}
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	size, _ := strconv.Atoi(c.DefaultQuery("size", "10"))

	// viewerID 来自 AuthOptional：登录用户能看到自己是否点赞，未登录为 0
	result, err := h.articleSvc.ListByAuthor(c.Request.Context(), uint(id), page, size, middleware.CurrentUserID(c))
	if err != nil {
		response.Fail(c, http.StatusInternalServerError, response.CodeServerError, "查询文章失败")
		return
	}
	response.OK(c, result)
}
