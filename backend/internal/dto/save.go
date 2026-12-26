package dto

// SaveToggleResp 收藏切换后的返回。saved = 操作后是否已收藏。
// 前端拿到后直接更新「收藏 / 已收藏」按钮状态，不用再查。
type SaveToggleResp struct {
	Saved bool `json:"saved"`
}
