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
	Page          int    `json:"page"`
	Size          int    `json:"size"`
	CategorySlug  string `json:"category_slug"`
	AuthorID      uint   `json:"author_id"`        // 按作者筛选，0 表示不筛选
	SavedByUserID uint   `json:"saved_by_user_id"` // 只查被该用户收藏的文章，0 表示不筛选（我的收藏页用）
	Keyword       string `json:"keyword"`          // 全文搜索关键词，空串表示不搜索（标题/摘要/正文/标签名模糊匹配）
}

// ArticleRepository 是文章数据访问的「接口」。
// service 层只依赖这个接口，不依赖具体实现——这就是依赖倒置。
type ArticleRepository interface {
	// List 返回当前页的文章和符合条件的总数（总数用于前端分页器）。
	List(ctx context.Context, q ArticleQuery) ([]model.Article, int64, error)
	// GetByID 按主键查单篇文章，附带作者、分类、标签。
	GetByID(ctx context.Context, id uint) (*model.Article, error)
	IncrementViews(ctx context.Context, id uint) error

	// Create 插入新文章。GORM 会根据 article.Tags 自动写入 article_tags 中间表，
	// 调用方只需把 Tags 填好，无需手动操作中间表。
	Create(ctx context.Context, a *model.Article) error

	// ListByAuthorAllStatus 查某作者的全部文章（含草稿），管理后台用。
	// 不加 status 过滤 = 草稿和已发布都返回；GORM 软删除自动过滤已删除的行。
	// 不分页，按更新时间倒序——管理页数据量小，一次拉完比做分页更简单。
	ListByAuthorAllStatus(ctx context.Context, authorID uint) ([]model.Article, error)
	// Update 更新文章（事务内：先替换标签关联，再更新字段）。
	Update(ctx context.Context, a *model.Article) error
	// Delete 软删除文章（GORM 只写 deleted_at，后续查询自动过滤掉）。
	Delete(ctx context.Context, id uint) error

	// 统计方法：分类、作者、统计页都复用，避免各写各的 SQL
	CountByCategory(ctx context.Context, categoryID uint) (int64, error)                      // 某分类的已发布文章数
	CountByAuthor(ctx context.Context, authorID uint) (int64, error)                          // 某作者的已发布文章数
	AuthorStats(ctx context.Context, authorID uint) (articles, views, likes int64, err error) // 作者文章数+总阅读+总点赞
	SiteStats(ctx context.Context) (articles, views, likes int64, err error)                  // 全站统计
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

	// 只查被某用户收藏的文章：JOIN article_saves（硬删表，没有 deleted_at，无需额外过滤）
	if q.SavedByUserID > 0 {
		query = query.Joins("JOIN article_saves ON article_saves.article_id = articles.id AND article_saves.user_id = ?", q.SavedByUserID)
	}

	// 全文搜索：标题 / 摘要 / 正文模糊匹配，或命中任一标签名。
	// 用子查询查标签（不写 JOIN，避免和 Preload/分页 Count 混淆）；
	// LIKE 在 utf8mb4_general_ci 下对英文不区分大小写、对中文做子串匹配，学习博客数据量小够用。
	// 后续数据量大了可换成 FULLTEXT + ngram 解析器做真正的全文检索。
	if q.Keyword != "" {
		like := "%" + q.Keyword + "%"
		query = query.Where(
			"(title LIKE ? OR summary LIKE ? OR content LIKE ? OR id IN ("+
				"SELECT article_id FROM article_tags JOIN tags ON tags.id = article_tags.tag_id WHERE tags.name LIKE ?))",
			like, like, like, like,
		)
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

// IncrementViews 用单条 SQL 原子递增浏览量，避免并发请求丢失更新。
func (r *gormArticleRepository) IncrementViews(ctx context.Context, id uint) error {
	result := r.db.WithContext(ctx).Model(&model.Article{}).
		Where("id = ? AND status = ?", id, "published").
		UpdateColumn("views", gorm.Expr("views + 1"))
	if result.Error != nil {
		return result.Error
	}
	if result.RowsAffected == 0 {
		return model.ErrNotFound
	}
	return nil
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

// Create 插入新文章。
// article.Tags 若已填充，GORM 会在插入文章后自动把关联写入 article_tags 中间表。
func (r *gormArticleRepository) Create(ctx context.Context, a *model.Article) error {
	return r.db.WithContext(ctx).Create(a).Error
}

// ListByAuthorAllStatus 查某作者全部文章（含草稿），按更新时间倒序。
func (r *gormArticleRepository) ListByAuthorAllStatus(ctx context.Context, authorID uint) ([]model.Article, error) {
	var articles []model.Article
	err := r.db.WithContext(ctx).
		Where("author_id = ?", authorID).
		// 管理页要显示分类名和标签，作者已知不必再 join
		Preload("Category").Preload("Tags").
		Order("updated_at DESC").
		Find(&articles).Error
	return articles, err
}

// Update 更新文章。用事务保证「字段更新」和「标签关联替换」要么都成功要么都回滚。
func (r *gormArticleRepository) Update(ctx context.Context, a *model.Article) error {
	return r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		// 1. 替换标签关联：用 a.Tags 整体替换该文章旧的 article_tags。
		//    旧标签不再关联、新标签加入——编辑标签时的期望行为。
		if err := tx.Model(a).Association("Tags").Replace(a.Tags); err != nil {
			return err
		}
		// 2. 更新文章字段。用 Select 显式指定列有两个原因：
		//    - Updates 默认「零值不更新」，会导致清空摘要/封面时写不进去；
		//      配合 Select 后，选中的列即使是零值（空串 / nil）也会被更新。
		//    - 只更新允许改的列：slug / created_at 不在此列（URL 稳定 + 创建时间不动）；
		//      status / published_at 在列里，M7 支持发布/取消发布时切换状态。
		return tx.Model(a).Select(
			"title", "summary", "content", "cover", "category_id", "reading_minutes",
			"status", "published_at",
		).Updates(a).Error
	})
}

// Delete 软删除。model 有 gorm.DeletedAt 字段，GORM 的 Delete 不会真删行，
// 只把 deleted_at 设为当前时间；后续所有查询自动带上 deleted_at IS NULL 过滤，
// 所以文章像「消失」了一样，但数据还在，误删可从数据库恢复。
func (r *gormArticleRepository) Delete(ctx context.Context, id uint) error {
	return r.db.WithContext(ctx).Delete(&model.Article{}, id).Error
}
