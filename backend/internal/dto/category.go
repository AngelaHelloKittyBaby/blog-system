package dto

// CategoryItem 分类列表项，带该分类下已发布文章的数量。
// 左侧导航栏显示「分类名 (n)」就靠 ArticleCount。
type CategoryItem struct {
	ID           uint   `json:"id"`
	Name         string `json:"name"`
	Slug         string `json:"slug"`
	Sort         int    `json:"sort"`
	ArticleCount int64  `json:"article_count"`
}
