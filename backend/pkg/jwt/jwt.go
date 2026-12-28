// Package jwt 封装 JWT（JSON Web Token）的签发与解析。
//
// JWT 是什么：三段式字符串 header.payload.signature，
//   - header：声明算法（这里固定 HS256）
//   - payload：放用户身份信息（uid/username/role）和过期时间 exp
//   - signature：用服务端密钥对前两段做 HMAC-SHA256，防篡改
//
// 前端登录后拿到 token，之后每个请求在 Header 里带 Authorization: Bearer <token>，
// 中间件校验签名 + 过期时间，通过就把用户信息塞进 context 供后续 handler 用。
//
// 为什么选 HS256：
//   - 对称加密，签发和校验用同一个密钥，部署简单（一个 JWT_SECRET 搞定）。
//   - 个人博客只有一个后端服务，不需要非对称的 RS256（那是多服务/第三方场景）。
package jwt

import (
	"crypto/rand"
	"encoding/hex"
	"errors"
	"time"

	"github.com/golang-jwt/jwt/v5"
)

// ErrTokenInvalid 统一表示「token 无效 / 已过期 / 签名不对」，
// 中间件不用区分具体原因，一律返回 401 让前端重新登录。
var ErrTokenInvalid = errors.New("token 无效或已过期")

// Claims 是我们往 token 里塞的自定义字段 + 标准字段。
// 嵌入 jwt.RegisteredClaims 自动获得 exp/iat 等标准声明的解析能力。
type Claims struct {
	UserID   uint   `json:"uid"`      // 用户主键，中间件用它查当前用户
	Username string `json:"username"` // 用户名，方便日志/展示
	Role     string `json:"role"`     // 角色：user / admin，做权限判断
	jwt.RegisteredClaims
}

// Manager 持有密钥和过期时长，所有签发/解析都走它。
// 做成结构体而不是包级变量，方便测试时注入不同密钥，也避免全局状态。
type Manager struct {
	secret []byte        // 签名密钥，来自配置 JWT_SECRET
	expire time.Duration // token 有效期
}

// New 创建一个 Manager。expireHours <= 0 时用默认 168 小时（7 天免登录）。
func New(secret string, expireHours int) *Manager {
	if expireHours <= 0 {
		expireHours = 168
	}
	return &Manager{
		secret: []byte(secret),
		expire: time.Duration(expireHours) * time.Hour,
	}
}

// Generate 为指定用户签发一个新 token。
func (m *Manager) Generate(userID uint, username, role string) (string, error) {
	jti, err := newJTI()
	if err != nil {
		return "", err
	}
	now := time.Now()
	claims := Claims{
		UserID:   userID,
		Username: username,
		Role:     role,
		RegisteredClaims: jwt.RegisteredClaims{
			ExpiresAt: jwt.NewNumericDate(now.Add(m.expire)), // 过期时间
			IssuedAt:  jwt.NewNumericDate(now),               // 签发时间
			Subject:   username,                              // 主题：用户名
			ID:        jti,                                   // token 唯一标识，用于撤销单个 token
		},
	}
	// 用 HS256 签名，返回完整的三式 token 字符串
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	signedToken, err := token.SignedString(m.secret)
	if err != nil {
		return "", err
	}
	return signedToken, nil
}

func newJTI() (string, error) {
	b := make([]byte, 16)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return hex.EncodeToString(b), nil
}

// Parse 校验并解析 token，成功返回 Claims，失败统一返回 ErrTokenInvalid。
func (m *Manager) Parse(tokenStr string) (*Claims, error) {
	claims := &Claims{}
	// ParseWithClaims 会自动校验签名和 exp（过期会返回 ErrTokenExpired）
	_, err := jwt.ParseWithClaims(tokenStr, claims, func(t *jwt.Token) (any, error) {
		// 关键：只接受 HMAC 系算法，防止「alg=none」之类的降级攻击
		if _, ok := t.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, ErrTokenInvalid
		}
		return m.secret, nil
	})
	if err != nil {
		return nil, ErrTokenInvalid
	}
	return claims, nil
}
