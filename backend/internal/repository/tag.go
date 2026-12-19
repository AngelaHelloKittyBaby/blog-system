package repository

import (
	"context"

	"blog/backend/internal/model"

	"gorm.io/gorm"
)

// TagStat 标签 + 关联文章数的查询结果行。
// 单独定义（而不是直接用 model.Tag）是因为多了一个聚合出来的 ArticleCount 字段。
type TagStat struct {
	ID           uint   `gorm:"column:id"`
	Name         string `gorm:"column:name"`
	Slug         string `gorm:"column:slug"`
	ArticleCount int64  `gorm:"column:article_count"`
}

// TagRepository 标签数据访问接口。
type TagRepository interface {
	// List 返回所有标签（model），暂存备用。
	List(ctx context.Context) ([]model.Tag, error)
	// ListWithCount 返回标签 + 每标签的已发布文章数，按文章数倒序。
	ListWithCount(ctx context.Context) ([]TagStat, error)
}

type gormTagRepository struct {
	db *gorm.DB
}

func NewTagRepository(db *gorm.DB) TagRepository {
	return &gormTagRepository{db: db}
}

func (r *gormTagRepository) List(ctx context.Context) ([]model.Tag, error) {
	var list []model.Tag
	err := r.db.WithContext(ctx).Order("id ASC").Find(&list).Error
	return list, err
}

// ListWithCount 用一条 LEFT JOIN 子查询统计每个标签的已发布文章数。
// 子查询里过滤 status='published' 且 deleted_at IS NULL，确保草稿和已删除文章不计入。
// ORDER BY article_count DESC 让热门标签排在前面，标签云直接用这个顺序。
func (r *gormTagRepository) ListWithCount(ctx context.Context) ([]TagStat, error) {
	var rows []TagStat
	err := r.db.WithContext(ctx).Raw(`
		SELECT t.id, t.name, t.slug,
			(SELECT COUNT(*)
			 FROM article_tags at
			 JOIN articles a ON a.id = at.article_id
			 WHERE at.tag_id = t.id
			   AND a.status = 'published'
			   AND a.deleted_at IS NULL) AS article_count
		FROM tags t
		ORDER BY article_count DESC, t.id ASC
	`).Scan(&rows).Error
	return rows, err
}
