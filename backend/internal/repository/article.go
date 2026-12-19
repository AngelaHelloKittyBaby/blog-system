// Package repository 是数据访问层。
// 只负责"怎么存取数据"，不负责"该不该这么查"（那是 service 的事）。
package repository

import (
	"context"
	"errors"

	"blog/backend/internal/model"

	"gorm.io/gorm"
)

// ArticleQuery 是文章列表的查询条件
// 单独定义一个结构体，避免List方法的参数列表越来越长。
type ArticleQuery struct {
	Page         int    `json:"page"`
	Size         int    `json:"size"`
	CategorySlug string `json:"category_slug"`
	AuthorID     uint   `json:"author_id"` // 按作者筛选，0 表示不筛选
}

// ArticleRepository 是文章数据访问的「接口」。
// service 层只依赖这个接口，不依赖具体实现——这就是依赖倒置。
type ArticleRepository interface {
	// List 返回当前页的文章和符合条件的总数（总数用于前端分页器）。
	List(ctx context.Context, q ArticleQuery) ([]model.Article, int64, error)
	// GetByID 按主键查单篇文章，附带作者、分类、标签。
	GetByID(ctx context.Context, id uint) (*model.Article, error)

	// 统计方法：分类、作者、统计页都复用，避免各写各的 SQL
	CountByCategory(ctx context.Context, categoryID uint) (int64, error)            // 某分类的已发布文章数
	CountByAuthor(ctx context.Context, authorID uint) (int64, error)               // 某作者的已发布文章数
	AuthorStats(ctx context.Context, authorID uint) (articles, views, likes int64, err error) // 作者文章数+总阅读+总点赞
	SiteStats(ctx context.Context) (articles, views, likes int64, err error)       // 全站统计
}

// gormArticleRepository 是接口的 GORM 实现。
// 结构体小写开头 = 包外不可见，外部只能通过构造函数拿到接口。
type gormArticleRepository struct {
	db *gorm.DB
}

// NewArticleRepository 是构造函数，返回接口类型而不是具体类型。
// 调用方拿到的是"能力"（接口），不是"实现"。
func NewArticleRepository(db *gorm.DB) ArticleRepository {
	return &gormArticleRepository{db: db}
}

// List 实现分页查询。
func (r *gormArticleRepository) List(ctx context.Context, q ArticleQuery) ([]model.Article, int64, error) {
	// WithContext 把请求的 context 传给 GORM：
	// 客户端断开连接时，正在执行的 SQL 也会被取消，不浪费数据库资源。
	query := r.db.WithContext(ctx).Model(&model.Article{}).
		Where("status = ?", "published") // 列表只展示已发布文章

	// 按分类筛选：用子查询把 slug 转成 category_id。
	// 不写 JOIN 是为了避免和 Preload 混淆，逻辑更直观。
	if q.CategorySlug != "" {
		query = query.Where("category_id IN (SELECT id FROM categories WHERE slug = ?)", q.CategorySlug)
	}

	// 按作者筛选：作者主页只展示该作者的文章
	if q.AuthorID > 0 {
		query = query.Where("author_id = ?", q.AuthorID)
	}

	// 先 Count 总数（用于分页），再加 Limit/Offset 查当前页。
	var total int64
	if err := query.Count(&total).Error; err != nil {
		return nil, 0, err
	}

	var articles []model.Article
	err := query.
		// Preload 解决 N+1 问题：一次性把关联的作者/分类/标签查出来，
		// 而不是循环每篇文章时再各查一次。
		Preload("Category").Preload("Author").Preload("Tags").
		Order("published_at DESC"). // 最新发布的排前面
		Offset((q.Page - 1) * q.Size).
		Limit(q.Size).
		Find(&articles).Error
	if err != nil {
		return nil, 0, err
	}
	return articles, total, nil
}

// GetByID 查单篇文章详情。
func (r *gormArticleRepository) GetByID(ctx context.Context, id uint) (*model.Article, error) {
	var article model.Article
	err := r.db.WithContext(ctx).
		Preload("Category").Preload("Author").Preload("Tags").
		First(&article, id).Error // First 按主键查，查不到返回 gorm.ErrRecordNotFound
	if err != nil {
		// 把 GORM 的"查不到"翻译成我们自己的领域错误，
		// 上层就不需要 import gorm 来判断了。
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, model.ErrNotFound
		}
		return nil, err
	}
	return &article, nil
}

// CountByCategory 统计某分类下已发布文章数量。
func (r *gormArticleRepository) CountByCategory(ctx context.Context, categoryID uint) (int64, error) {
	var count int64
	err := r.db.WithContext(ctx).Model(&model.Article{}).
		Where("status = ? AND category_id = ?", "published", categoryID).
		Count(&count).Error
	return count, err
}

// CountByAuthor 统计某作者已发布文章数量。
func (r *gormArticleRepository) CountByAuthor(ctx context.Context, authorID uint) (int64, error) {
	var count int64
	err := r.db.WithContext(ctx).Model(&model.Article{}).
		Where("status = ? AND author_id = ?", "published", authorID).
		Count(&count).Error
	return count, err
}

// AuthorStats 一次查出某作者的文章数、总阅读、总点赞。
// 用 Select 聚合 + Scan，只发一次查询，比循环 count 高效。
func (r *gormArticleRepository) AuthorStats(ctx context.Context, authorID uint) (articles, views, likes int64, err error) {
	var row struct {
		Articles int64
		Views    int64
		Likes    int64
	}
	err = r.db.WithContext(ctx).Model(&model.Article{}).
		Select("COUNT(*) AS articles, COALESCE(SUM(views),0) AS views, COALESCE(SUM(likes),0) AS likes").
		Where("status = ? AND author_id = ?", "published", authorID).
		Scan(&row).Error
	return row.Articles, row.Views, row.Likes, err
}

// SiteStats 全站统计：已发布文章总数、总阅读、总点赞。
func (r *gormArticleRepository) SiteStats(ctx context.Context) (articles, views, likes int64, err error) {
	var row struct {
		Articles int64
		Views    int64
		Likes    int64
	}
	err = r.db.WithContext(ctx).Model(&model.Article{}).
		Select("COUNT(*) AS articles, COALESCE(SUM(views),0) AS views, COALESCE(SUM(likes),0) AS likes").
		Where("status = ?", "published").
		Scan(&row).Error
	return row.Articles, row.Views, row.Likes, err
}
