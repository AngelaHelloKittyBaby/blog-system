// Package middleware 放 Gin 中间件。
//
// 鉴权思路：
//   - AuthRequired 从 Authorization 头取 Bearer token，校验签名+过期，
//     把解析出的用户信息（uid/username/role）塞进 gin.Context。
//   - 后续 handler 通过 middleware.CurrentUserID(c) 拿到当前登录用户。
//   - AdminRequired 叠在 AuthRequired 之上，再判断角色是不是 admin。
//
// 失败一律返回 401（登录问题）或 403（权限问题），不泄露具体原因。
package middleware

import (
	"net/http"
	"strings"

	"blog/backend/internal/cache"
	"blog/backend/pkg/jwt"
	"blog/backend/pkg/response"

	"github.com/gin-gonic/gin"
)

// 用自定义类型做 context 键，避免和其他中间件/handler 的字符串键撞车。
type contextKey string

const claimsKey contextKey = "auth_claims"

// SetClaims 把解析后的 claims 写入 context（中间件调用）。
func SetClaims(c *gin.Context, claims *jwt.Claims) {
	c.Set(string(claimsKey), claims)
}

// GetClaims 从 context 取出当前登录用户的 claims；未登录返回 nil。
func GetClaims(c *gin.Context) *jwt.Claims {
	v, ok := c.Get(string(claimsKey))
	if !ok {
		return nil
	}
	claims, _ := v.(*jwt.Claims)
	return claims
}

// CurrentUserID 便捷取当前登录用户的 uid；未登录返回 0。
// handler 里最常用的就是它。
func CurrentUserID(c *gin.Context) uint {
	cl := GetClaims(c)
	if cl == nil {
		return 0
	}
	return cl.UserID
}

// CurrentUserIsAdmin 判断当前登录用户是否是 admin。
// 用于「作者本人 或 admin 可操作」这类权限判断（比如删评论：作者能删自己的，admin 能删所有人的）。
// 未登录时 GetClaims 返回 nil → false。
func CurrentUserIsAdmin(c *gin.Context) bool {
	cl := GetClaims(c)
	return cl != nil && cl.Role == "admin"
}

// bearerToken 从 Authorization 头提取 token，兼容 "Bearer " 前缀大小写。
func bearerToken(c *gin.Context) string {
	h := c.GetHeader("Authorization")
	if h == "" {
		return ""
	}
	const prefix = "Bearer "
	if len(h) > len(prefix) && strings.EqualFold(h[:len(prefix)], prefix) {
		return strings.TrimSpace(h[len(prefix):])
	}
	return ""
}

func BearerToken(c *gin.Context) string {
	return bearerToken(c)
}

func tokenRevoked(c *gin.Context, store cache.Cache, claims *jwt.Claims) bool {
	if store == nil || claims == nil || claims.ID == "" {
		return false
	}
	var revoked bool
	return store.Get(c.Request.Context(), cache.KeyRevokedToken(claims.ID), &revoked) && revoked
}

// AuthRequired 登录校验中间件。
// 无 token / token 无效或过期 → 40101 并中断请求；通过则把用户信息塞进 context。
func AuthRequired(jwtMgr *jwt.Manager, caches ...cache.Cache) gin.HandlerFunc {
	var cacheStore cache.Cache
	if len(caches) > 0 {
		cacheStore = caches[0]
	}
	return func(c *gin.Context) {
		tokenStr := bearerToken(c)
		if tokenStr == "" {
			response.Fail(c, http.StatusUnauthorized, response.CodeUnauthorized, "未登录")
			c.Abort()
			return
		}
		claims, err := jwtMgr.Parse(tokenStr)
		if err != nil {
			response.Fail(c, http.StatusUnauthorized, response.CodeUnauthorized, "登录已过期，请重新登录")
			c.Abort()
			return
		}
		if claims.ID == "" {
			response.Fail(c, http.StatusUnauthorized, response.CodeUnauthorized, "登录凭证已更新，请重新登录")
			c.Abort()
			return
		}
		if tokenRevoked(c, cacheStore, claims) {
			response.Fail(c, http.StatusUnauthorized, response.CodeUnauthorized, "登录已失效，请重新登录")
			c.Abort()
			return
		}
		SetClaims(c, claims)
		c.Next()
	}
}

// AuthOptional 可选鉴权中间件：有有效 token 就解析写入 context（让 handler 能通过
// CurrentUserID 拿到当前用户），没有 token 或 token 无效/过期则放行（视为未登录，uid=0）。
// 用于「公开但需要区分作者本人」的接口——比如文章详情：草稿只有作者能看，
// 作者本人登录后访问要能看到自己的草稿，但访客访问已发布文章不需要登录。
func AuthOptional(jwtMgr *jwt.Manager, caches ...cache.Cache) gin.HandlerFunc {
	var cacheStore cache.Cache
	if len(caches) > 0 {
		cacheStore = caches[0]
	}
	return func(c *gin.Context) {
		tokenStr := bearerToken(c)
		if tokenStr == "" {
			c.Next()
			return
		}
		claims, err := jwtMgr.Parse(tokenStr)
		if err != nil {
			// token 无效/过期也放行，当作未登录处理，不打断公开访问
			c.Next()
			return
		}
		if claims.ID == "" {
			c.Next()
			return
		}
		if tokenRevoked(c, cacheStore, claims) {
			c.Next()
			return
		}
		SetClaims(c, claims)
		c.Next()
	}
}

// AdminRequired 管理员校验中间件。
// 必须紧跟在 AuthRequired 之后用（先确认登录态，再判断角色）。
// 非 admin → 40301。
func AdminRequired() gin.HandlerFunc {
	return func(c *gin.Context) {
		cl := GetClaims(c)
		if cl == nil || cl.Role != "admin" {
			response.Fail(c, http.StatusForbidden, response.CodeForbidden, "无权限")
			c.Abort()
			return
		}
		c.Next()
	}
}
