package dto

// RegisterReq 注册请求体。
// binding:"required" 让 gin 在参数缺失时直接返回 400，不用手写判空。
type RegisterReq struct {
	Username string `json:"username" binding:"required"` // 登录名，唯一
	Password string `json:"password" binding:"required"` // 明文密码，service 里哈希
	Nickname string `json:"nickname"`                    // 可选，不填则用用户名兜底
	Email    string `json:"email"`                       // 可选
}

// LoginReq 登录请求体。
type LoginReq struct {
	Username string `json:"username" binding:"required"`
	Password string `json:"password" binding:"required"`
}

// UserInfo 对外暴露的用户信息——脱敏版本，绝不包含 PasswordHash。
// /me、登录/注册响应里的 user 字段都用它。
// 除登录态必需字段外，额外带上「可编辑资料字段」（bio/email/identity/tech_stack/focus），
// 这样资料编辑页的表单初始值可以直接用 useAuth.user，编辑保存后也能就地刷新。
type UserInfo struct {
	ID        uint     `json:"id"`
	Username  string   `json:"username"`
	Nickname  string   `json:"nickname"`
	Avatar    string   `json:"avatar"`
	Role      string   `json:"role"` // user / admin（权限角色，不是展示头衔）
	Bio       string   `json:"bio"`
	Email     string   `json:"email"`
	Identity  string   `json:"identity"` // 展示头衔，如「全栈开发者」
	TechStack []string `json:"tech_stack"`
	Focus     []string `json:"focus"`
}

// TokenResp 登录/注册成功返回：token + 脱敏用户信息。
// 前端拿到 token 后存起来，后续请求带在 Authorization 头。
type TokenResp struct {
	Token string   `json:"token"`
	User  UserInfo `json:"user"`
}
