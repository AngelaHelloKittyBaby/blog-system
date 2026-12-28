package handler

import (
	"errors"
	"net/http"

	"blog/backend/internal/dto"
	"blog/backend/internal/middleware"
	"blog/backend/internal/model"
	"blog/backend/internal/service"
	"blog/backend/pkg/response"

	"github.com/gin-gonic/gin"
)

// AuthHandler 注册 / 登录 / 当前用户信息。
type AuthHandler struct {
	svc *service.AuthService
}

func NewAuthHandler(svc *service.AuthService) *AuthHandler {
	return &AuthHandler{svc: svc}
}

// Register 处理 POST /api/auth/register
func (h *AuthHandler) Register(c *gin.Context) {
	var req dto.RegisterReq
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Fail(c, http.StatusBadRequest, response.CodeBadRequest, "请求参数不合法")
		return
	}
	resp, err := h.svc.Register(c.Request.Context(), req)
	if err != nil {
		h.failRegister(c, err)
		return
	}
	response.OK(c, resp)
}

// Login 处理 POST /api/auth/login
func (h *AuthHandler) Login(c *gin.Context) {
	var req dto.LoginReq
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Fail(c, http.StatusBadRequest, response.CodeBadRequest, "请求参数不合法")
		return
	}
	resp, err := h.svc.Login(c.Request.Context(), req)
	if err != nil {
		// 登录失败（用户名或密码错误）统一 401，不区分原因
		if errors.Is(err, model.ErrInvalidCredentials) {
			response.Fail(c, http.StatusUnauthorized, response.CodeUnauthorized, err.Error())
			return
		}
		response.Fail(c, http.StatusInternalServerError, response.CodeServerError, "登录失败")
		return
	}
	response.OK(c, resp)
}

func (h *AuthHandler) Logout(c *gin.Context) {
	h.svc.Logout(c.Request.Context(), middleware.BearerToken(c))
	response.OK(c, nil)
}

// Me 处理 GET /api/auth/me。
// 路由层会先挂 AuthRequired 中间件，所以这里 CurrentUserID 一定能拿到值；
// 仍兜底处理「token 有效但用户已被删」的情况，返回 401 让前端登出。
func (h *AuthHandler) Me(c *gin.Context) {
	info, err := h.svc.GetByID(c.Request.Context(), middleware.CurrentUserID(c))
	if err != nil {
		if errors.Is(err, model.ErrNotFound) {
			response.Fail(c, http.StatusUnauthorized, response.CodeUnauthorized, "用户不存在")
			return
		}
		response.Fail(c, http.StatusInternalServerError, response.CodeServerError, "获取用户信息失败")
		return
	}
	response.OK(c, info)
}

// UpdateMe 处理 PUT /api/profile/me —— 编辑当前登录用户的资料。
// 路由层已挂 AuthRequired，进到这里说明已登录；从 context 取 uid 确定改谁。
func (h *AuthHandler) UpdateMe(c *gin.Context) {
	var req dto.UpdateProfileReq
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Fail(c, http.StatusBadRequest, response.CodeBadRequest, "请求参数不合法")
		return
	}
	info, err := h.svc.UpdateProfile(c.Request.Context(), middleware.CurrentUserID(c), req)
	if err != nil {
		if errors.Is(err, model.ErrNotFound) {
			response.Fail(c, http.StatusUnauthorized, response.CodeUnauthorized, "用户不存在")
			return
		}
		// 资料校验失败 → 400，把具体错误信息透传给前端展示
		if errors.Is(err, model.ErrNicknameEmpty) ||
			errors.Is(err, model.ErrNicknameTooLong) ||
			errors.Is(err, model.ErrBioTooLong) {
			response.Fail(c, http.StatusBadRequest, response.CodeBadRequest, err.Error())
			return
		}
		response.Fail(c, http.StatusInternalServerError, response.CodeServerError, "更新资料失败")
		return
	}
	response.OK(c, info)
}

// failRegister 把注册时 service 返回的领域错误翻译成统一 HTTP 响应。
func (h *AuthHandler) failRegister(c *gin.Context, err error) {
	switch {
	case errors.Is(err, model.ErrUsernameEmpty),
		errors.Is(err, model.ErrUsernameTooLong),
		errors.Is(err, model.ErrPasswordTooShort),
		errors.Is(err, model.ErrUsernameTaken):
		// 都是客户端输入问题 → 400，把具体错误信息透传给前端展示
		response.Fail(c, http.StatusBadRequest, response.CodeBadRequest, err.Error())
	default:
		response.Fail(c, http.StatusInternalServerError, response.CodeServerError, "注册失败")
	}
}
