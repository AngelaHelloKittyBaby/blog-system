package dto

// ProfileResponse 站长（站点所有者）的资料。
// 字段名刻意和前端 profile 对象对齐，前端以后直接用，不用改字段映射：
//   - name    = 用户昵称（前端叫 name，库里是 nickname）
//   - role    = 展示头衔（库里是 identity，不是权限 role）
//   - stats   = 该站长文章的总数 / 总阅读 / 总点赞
type ProfileResponse struct {
	ID        uint     `json:"id"`
	Name      string   `json:"name"`
	Avatar    string   `json:"avatar"`
	Role      string   `json:"role"`
	Bio       string   `json:"bio"`
	Email     string   `json:"email"`
	TechStack []string `json:"tech_stack"`
	Focus     []string `json:"focus"`
	Following int      `json:"following"`
	Followers int      `json:"followers"`
	Stats     struct {
		Articles int64 `json:"articles"`
		Views    int64 `json:"views"`
		Likes    int64 `json:"likes"`
	} `json:"stats"`
}

// UpdateProfileReq 编辑「我的资料」请求体（PUT /api/profile/me，需登录）。
// 所有字段可选，实现「部分更新」：
//   - 标量用指针：nil = 前端没传这个字段，不更新；有值（含空串）= 更新成该值
//   - 切片字段：nil = 没传不更新；空切片 [] = 清空该标签列表
//     （Gin JSON 反序列化：缺失键 → nil；显式 "tech_stack":[] → 空非 nil 切片，据此区分）
type UpdateProfileReq struct {
	Nickname  *string  `json:"nickname"`
	Avatar    *string  `json:"avatar"`
	Bio       *string  `json:"bio"`
	Email     *string  `json:"email"`
	Identity  *string  `json:"identity"`
	TechStack []string `json:"tech_stack"`
	Focus     []string `json:"focus"`
}
