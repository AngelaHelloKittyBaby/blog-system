package dto

// AuthorItem 作者列表项，带该作者的文章数量。
type AuthorItem struct {
	ID           uint   `json:"id"`
	Nickname     string `json:"nickname"`
	Avatar       string `json:"avatar"`
	Bio          string `json:"bio"`
	Identity     string `json:"identity"` // 展示头衔，如「全栈开发者」
	ArticleCount int64  `json:"article_count"`
	Following    int    `json:"following"` // 关注数（冗余存储，库里有真实值）
	Followers    int    `json:"followers"` // 粉丝数（冗余存储，库里有真实值）
}

// AuthorDetail 作者详情 = 列表项 + 总阅读 + 总点赞。
// 用结构体嵌入复用 AuthorItem 的字段。
type AuthorDetail struct {
	AuthorItem
	Views int64 `json:"views"` // 该作者所有文章的总阅读
	Likes int64 `json:"likes"` // 总点赞
}
