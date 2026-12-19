package dto

// TagItem 标签列表项，带该标签关联的已发布文章数。
// 侧边栏的标签云需要按文章数排序展示，所以 ArticleCount 必须有。
type TagItem struct {
	ID           uint   `json:"id"`
	Name         string `json:"name"`
	Slug         string `json:"slug"`
	ArticleCount int64  `json:"article_count"`
}
