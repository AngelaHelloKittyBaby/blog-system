package model

import "time"

// Category 对应文章分类表 categories。
// 前端目前有 9 个分类（Go 语言 / 后端开发 / 前端开发 ...），
// 每个分类有名字和用于 URL 的 slug。
type Category struct {
	ID        uint      `gorm:"primarykey" json:"id"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`

	// Name 分类显示名，例如「Go 语言」
	// uniqueIndex 保证不能有两个同名分类
	Name string `gorm:"size:64;uniqueIndex;not null" json:"name"`

	// Slug 用于 URL 的英文标识，例如 go-lang
	// 单独存 slug 而不是直接拿 Name 拼 URL，是因为中文需要转义，不稳定
	Slug string `gorm:"size:64;uniqueIndex;not null" json:"slug"`

	// Sort 控制分类在左侧导航栏里的显示顺序，数字越小越靠前
	Sort int `gorm:"default:0" json:"sort"`
}

// TableName 显式指定表名，避免 GORM 自动复数化带来的不确定性。
func (Category) TableName() string {
	return "categories"
}

// Validate 分类自身的合法性校验。
// 名称和 slug 是分类的身份标识，缺一个都不能建。
func (c *Category) Validate() error {
	if c.Name == "" {
		return ErrCategoryNameEmpty
	}
	if c.Slug == "" {
		return ErrCategorySlugEmpty
	}
	return nil
}
