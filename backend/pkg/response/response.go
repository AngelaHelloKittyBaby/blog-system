// Package response 提供统一的 API 响应格式。
// 所有接口的返回都长这样：{code, message, data}
// handler 只需要调 response.OK(c, data) 或 response.Fail(c, ...)，
// 不用关心 HTTP 状态码和 JSON 结构的细节。
package response

import (
	"net/http"

	"github.com/gin-gonic/gin"
)

// 业务错误码约定（和 HTTP 状态码区分开）：
// HTTP 状态码给浏览器/网关看，业务码给前端做精细判断。
const (
	CodeSuccess      = 0     // 成功
	CodeBadRequest   = 40001 // 参数错误
	CodeUnauthorized = 40101 // 未登录或 token 失效
	CodeForbidden    = 40301 // 已登录但无权限
	CodeNotFound     = 40401 // 资源不存在
	CodeServerError  = 50001 // 服务器内部错误
)

// Body 是统一的响应体结构。
// Data 用 any（任意类型），列表、对象、null 都能装。
// omitempty：Data 为 nil 时 JSON 里直接省略这个字段，响应更干净。
type Body struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
	Data    any    `json:"data,omitempty"`
}

// OK 返回成功响应。data 可以是任意可序列化的值。
func OK(c *gin.Context, data any) {
	c.JSON(http.StatusOK, Body{Code: CodeSuccess, Message: "ok", Data: data})
}

// Fail 返回失败响应。
// httpStatus 是 HTTP 状态码（404/400...），code 是业务码，msg 是给人看的错误描述。
func Fail(c *gin.Context, httpStatus int, code int, msg string) {
	c.JSON(httpStatus, Body{Code: code, Message: msg})
}
