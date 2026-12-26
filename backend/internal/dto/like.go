package dto

// LikeToggleResp 点赞切换后的返回。
// liked = 操作后是否处于点赞状态；count = 该文章最新点赞总数。
// 前端拿到后直接更新按钮高亮和计数显示，不用再发一次查询。
type LikeToggleResp struct {
	Liked bool `json:"liked"`
	Count int  `json:"count"`
}
