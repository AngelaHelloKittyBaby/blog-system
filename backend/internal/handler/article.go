// Package handler 是 HTTP 处理层，只负责协议相关的事。
package handler

import (
	"errors"
	"net/http"
	"strconv"

	"blog/backend/internal/dto"
	"blog/backend/internal/middleware"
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

// List 处理 GET /api/articles?page=1&size=10&category=go-lang&q=关键词
// q 是全文搜索关键词（标题/摘要/正文/标签名模糊匹配），空串表示不搜索。
func (h *ArticleHandler) List(c *gin.Context) {
	// c.Query 取 URL query 参数，取不到返回空字符串
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	size, _ := strconv.Atoi(c.DefaultQuery("size", "10"))
	category := c.Query("category")
	keyword := c.Query("q") // 搜索关键词

	// c.Request.Context() 把请求生命周期传给下层（客户端断开可取消 SQL）
	// viewerID 来自 AuthOptional：登录用户能看到自己是否点赞，未登录为 0
	result, err := h.svc.List(c.Request.Context(), page, size, category, keyword, middleware.CurrentUserID(c))
	if err != nil {
		response.Fail(c, http.StatusInternalServerError, response.CodeServerError, "查询文章失败")
		return
	}
	response.OK(c, result)
}

// ListSaved 处理 GET /api/articles/me/saved（需登录）：当前用户的收藏文章列表。
func (h *ArticleHandler) ListSaved(c *gin.Context) {
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	size, _ := strconv.Atoi(c.DefaultQuery("size", "10"))
	uid := middleware.CurrentUserID(c) // 路由挂了 AuthRequired，uid 必不为 0
	result, err := h.svc.ListSavedByUser(c.Request.Context(), uid, page, size)
	if err != nil {
		response.Fail(c, http.StatusInternalServerError, response.CodeServerError, "查询收藏失败")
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

	article, err := h.svc.Detail(c.Request.Context(), uint(id), middleware.CurrentUserID(c))
	if err != nil {
		// 按领域错误类型映射 HTTP 状态码——这就是当初集中定义 errors 的回报
		if errors.Is(err, model.ErrNotFound) {
			response.Fail(c, http.StatusNotFound, response.CodeNotFound, "文章不存在")
			return
		}
		response.Fail(c, http.StatusInternalServerError, response.CodeServerError, "查询文章失败")
		return
	}
	// 安全：草稿只有作者本人能看。未登录时 CurrentUserID 返回 0，草稿作者 id 必不为 0，
	// 所以访客 / 其他用户猜到草稿 id 也会得到 404，不会泄露草稿存在。
	if article.Status == "draft" && article.Author.ID != middleware.CurrentUserID(c) {
		response.Fail(c, http.StatusNotFound, response.CodeNotFound, "文章不存在")
		return
	}
	response.OK(c, article)
}

// Create 处理 POST /api/articles（发布新文章）。
// 路由层已挂 AuthRequired + AdminRequired，能进到这里说明当前用户是已登录的 admin；
// handler 只需从 context 取当前用户 id 作为作者，其余交给 service。
func (h *ArticleHandler) Create(c *gin.Context) {
	var req dto.CreateArticleReq
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Fail(c, http.StatusBadRequest, response.CodeBadRequest, "请求参数不合法")
		return
	}
	// AuthRequired 中间件已把解析出的 uid 塞进 context
	uid := middleware.CurrentUserID(c)

	article, err := h.svc.Create(c.Request.Context(), uid, req)
	if err != nil {
		switch {
		case errors.Is(err, model.ErrNotFound):
			// 前端传的 category_slug 在库里不存在
			response.Fail(c, http.StatusNotFound, response.CodeNotFound, "分类不存在")
		case errors.Is(err, model.ErrArticleTitleEmpty),
			errors.Is(err, model.ErrArticleContentEmpty),
			errors.Is(err, model.ErrArticleCategoryRequired):
			// 业务校验失败，把具体错误信息透传给前端展示
			response.Fail(c, http.StatusBadRequest, response.CodeBadRequest, err.Error())
		default:
			response.Fail(c, http.StatusInternalServerError, response.CodeServerError, "发布文章失败")
		}
		return
	}
	response.OK(c, article)
}

// ManageList 处理 GET /api/articles/manage（admin 看自己的全部文章，含草稿）。
// 路由层已挂 AuthRequired + AdminRequired，能进来说明是已登录 admin；
// 用当前用户 id 过滤，只返回他自己的文章。
func (h *ArticleHandler) ManageList(c *gin.Context) {
	uid := middleware.CurrentUserID(c)
	items, err := h.svc.ListForManage(c.Request.Context(), uid)
	if err != nil {
		response.Fail(c, http.StatusInternalServerError, response.CodeServerError, "查询文章失败")
		return
	}
	response.OK(c, items)
}

// Update 处理 PUT /api/articles/:id（编辑自己的文章）。
func (h *ArticleHandler) Update(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		response.Fail(c, http.StatusBadRequest, response.CodeBadRequest, "文章 ID 不合法")
		return
	}
	var req dto.UpdateArticleReq
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Fail(c, http.StatusBadRequest, response.CodeBadRequest, "请求参数不合法")
		return
	}
	uid := middleware.CurrentUserID(c)
	article, err := h.svc.Update(c.Request.Context(), uid, uint(id), req)
	if err != nil {
		switch {
		case errors.Is(err, model.ErrNotFound):
			response.Fail(c, http.StatusNotFound, response.CodeNotFound, "文章不存在")
		case errors.Is(err, model.ErrForbidden):
			// 改别人的文章 → 403
			response.Fail(c, http.StatusForbidden, response.CodeForbidden, "无权操作该文章")
		case errors.Is(err, model.ErrArticleTitleEmpty),
			errors.Is(err, model.ErrArticleContentEmpty),
			errors.Is(err, model.ErrArticleCategoryRequired):
			response.Fail(c, http.StatusBadRequest, response.CodeBadRequest, err.Error())
		default:
			response.Fail(c, http.StatusInternalServerError, response.CodeServerError, "更新文章失败")
		}
		return
	}
	response.OK(c, article)
}

// Delete 处理 DELETE /api/articles/:id（软删除自己的文章）。
func (h *ArticleHandler) Delete(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		response.Fail(c, http.StatusBadRequest, response.CodeBadRequest, "文章 ID 不合法")
		return
	}
	uid := middleware.CurrentUserID(c)
	if err := h.svc.Delete(c.Request.Context(), uid, uint(id)); err != nil {
		switch {
		case errors.Is(err, model.ErrNotFound):
			response.Fail(c, http.StatusNotFound, response.CodeNotFound, "文章不存在")
		case errors.Is(err, model.ErrForbidden):
			response.Fail(c, http.StatusForbidden, response.CodeForbidden, "无权操作该文章")
		default:
			response.Fail(c, http.StatusInternalServerError, response.CodeServerError, "删除文章失败")
		}
		return
	}
	response.OK(c, nil)
}
