package service

import (
	"context"
	"errors"
	"strings"
	"time"

	"blog/backend/internal/cache"
	"blog/backend/internal/dto"
	"blog/backend/internal/model"
	"blog/backend/internal/repository"
	"blog/backend/pkg/jwt"
	"blog/backend/pkg/password"
)

// AuthService 注册 / 登录 / 当前用户信息。
// 依赖：用户数据访问（userRepo）+ token 管理器（jwtMgr），密码哈希走 password 工具包。
type AuthService struct {
	cache    cache.Cache
	userRepo repository.UserRepository
	jwtMgr   *jwt.Manager
}

func NewAuthService(userRepo repository.UserRepository, jwtMgr *jwt.Manager, caches ...cache.Cache) *AuthService {
	s := &AuthService{userRepo: userRepo, jwtMgr: jwtMgr}
	if len(caches) > 0 {
		s.cache = caches[0]
	}
	return s
}

// Register 注册新用户，成功后直接签发 token（注册即登录，少跳一次登录页）。
// 流程：参数校验 → 用户名查重 → 密码哈希 → 落库 → 签发 token。
func (s *AuthService) Register(ctx context.Context, req dto.RegisterReq) (*dto.TokenResp, error) {
	// 1. 基本校验（用户名非空已有 binding，但 service 层再兜一层更稳）
	if req.Username == "" {
		return nil, model.ErrUsernameEmpty
	}
	if len(req.Password) < 6 {
		return nil, model.ErrPasswordTooShort
	}

	// 2. 用户名唯一性：先查后建。查到非 ErrNotFound 的错误直接上抛；
	//    查到已存在 → 返回 ErrUsernameTaken；查不到（ErrNotFound）→ 继续注册。
	existing, err := s.userRepo.FindByUsername(ctx, req.Username)
	if err != nil && !errors.Is(err, model.ErrNotFound) {
		return nil, err
	}
	if existing != nil {
		return nil, model.ErrUsernameTaken
	}

	// 3. 密码哈希（绝不存明文）
	hash, err := password.Hash(req.Password)
	if err != nil {
		return nil, err
	}

	// 4. 组装用户：昵称空就用用户名兜底，角色默认 user
	nickname := req.Nickname
	if nickname == "" {
		nickname = req.Username
	}
	u := &model.User{
		Username:     req.Username,
		PasswordHash: hash,
		Nickname:     nickname,
		Avatar:       "/default-avatar.svg",
		Email:        req.Email,
		Role:         "user",
	}
	if err := u.Validate(); err != nil {
		return nil, err
	}

	// 5. 落库
	if err := s.userRepo.Create(ctx, u); err != nil {
		return nil, err
	}

	// 6. 签发 token 并返回
	return s.buildTokenResp(u)
}

// Login 登录：查用户 → 校验密码 → 签发 token。
// 安全要点：「用户名不存在」和「密码错误」都返回同一个 ErrInvalidCredentials，
// 避免攻击者通过不同响应枚举出哪些用户名是已注册的。
func (s *AuthService) Login(ctx context.Context, req dto.LoginReq) (*dto.TokenResp, error) {
	u, err := s.userRepo.FindByUsername(ctx, req.Username)
	if err != nil {
		if errors.Is(err, model.ErrNotFound) {
			return nil, model.ErrInvalidCredentials
		}
		return nil, err
	}
	if !password.Verify(req.Password, u.PasswordHash) {
		return nil, model.ErrInvalidCredentials
	}
	return s.buildTokenResp(u)
}

func (s *AuthService) Logout(ctx context.Context, tokenStr string) {
	if s.cache == nil || tokenStr == "" {
		return
	}
	claims, err := s.jwtMgr.Parse(tokenStr)
	if err != nil || claims.ID == "" || claims.ExpiresAt == nil {
		return
	}
	ttl := time.Until(claims.ExpiresAt.Time)
	if ttl <= 0 {
		return
	}
	s.cache.Set(ctx, cache.KeyRevokedToken(claims.ID), true, ttl)
}

// GetByID 给 /me 接口用：凭 token 解析出的 uid 取当前登录用户的脱敏信息。
func (s *AuthService) GetByID(ctx context.Context, id uint) (*dto.UserInfo, error) {
	u, err := s.userRepo.FindByID(ctx, id)
	if err != nil {
		return nil, err
	}
	return toUserInfo(u), nil
}

// UpdateProfile 编辑当前登录用户的资料（部分更新）。
// 先取出完整用户，只覆盖请求里显式提供的字段，校验通过后保存，返回更新后的脱敏信息。
func (s *AuthService) UpdateProfile(ctx context.Context, userID uint, req dto.UpdateProfileReq) (*dto.UserInfo, error) {
	u, err := s.userRepo.FindByID(ctx, userID)
	if err != nil {
		return nil, err // token 有效但用户已被删 → ErrNotFound
	}
	// 标量字段：指针非 nil 才更新（nil = 前端没传，保持原值）
	if req.Nickname != nil {
		nick := strings.TrimSpace(*req.Nickname)
		if nick == "" {
			return nil, model.ErrNicknameEmpty
		}
		if len(nick) > 64 {
			return nil, model.ErrNicknameTooLong
		}
		u.Nickname = nick
	}
	if req.Avatar != nil {
		u.Avatar = *req.Avatar
	}
	if req.Bio != nil {
		if len(*req.Bio) > 500 {
			return nil, model.ErrBioTooLong
		}
		u.Bio = *req.Bio
	}
	if req.Email != nil {
		u.Email = *req.Email
	}
	if req.Identity != nil {
		u.Identity = *req.Identity
	}
	// 切片字段：nil = 没传不更新；空切片 = 清空
	if req.TechStack != nil {
		u.TechStack = req.TechStack
	}
	if req.Focus != nil {
		u.Focus = req.Focus
	}
	if err := s.userRepo.Update(ctx, u); err != nil {
		return nil, err
	}
	if s.cache != nil {
		s.cache.Del(ctx, cache.KeyProfile)
	}
	return toUserInfo(u), nil
}

// toUserInfo 把 model.User 转成对外脱敏的 UserInfo（含可编辑资料字段），
// 统一出口避免 GetByID / 登录 / 编辑三处重复写字段映射。
func toUserInfo(u *model.User) *dto.UserInfo {
	return &dto.UserInfo{
		ID:        u.ID,
		Username:  u.Username,
		Nickname:  u.Nickname,
		Avatar:    u.Avatar,
		Role:      u.Role,
		Bio:       u.Bio,
		Email:     u.Email,
		Identity:  u.Identity,
		TechStack: u.TechStack,
		Focus:     u.Focus,
	}
}

// buildTokenResp 统一组装「token + 脱敏用户」响应，注册和登录复用。
func (s *AuthService) buildTokenResp(u *model.User) (*dto.TokenResp, error) {
	token, err := s.jwtMgr.Generate(u.ID, u.Username, u.Role)
	if err != nil {
		return nil, err
	}
	return &dto.TokenResp{
		Token: token,
		User:  *toUserInfo(u),
	}, nil
}
