package dto

// StatsResponse 全站统计，供首页/侧边栏展示。
type StatsResponse struct {
	Articles int64 `json:"articles"` // 已发布文章总数
	Views    int64 `json:"views"`    // 总阅读量
	Likes    int64 `json:"likes"`    // 总点赞数
}
