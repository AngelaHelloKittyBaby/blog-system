// Package service 是业务逻辑层。
// 它编排 repository，做参数约束、权限判断、事务等业务规则。
// 注意：service 不 import gin，也不知道 HTTP 的存在。
package service

import (
	"context"
	"fmt"
	"log"
	"time"
	"unicode/utf8"

	"blog/backend/internal/cache"
	"blog/backend/internal/dto"
	"blog/backend/internal/model"
	"blog/backend/internal/repository"
)

type ArticleService struct {
	cache        cache.Cache
	repo         repository.ArticleRepository
	categoryRepo repository.CategoryRepository // 创建文章时把 slug 转成 category_id
	tagRepo      repository.TagRepository      // 创建文章时 find-or-create 标签
	likeRepo     repository.LikeRepository     // 标记「当前用户是否点赞」（列表/详情页用）
	saveRepo     repository.SaveRepository     // 标记「当前用户是否收藏」（列表/详情/我的收藏页用）
}

func NewArticleService(repo repository.ArticleRepository, categoryRepo repository.CategoryRepository, tagRepo repository.TagRepository, likeRepo repository.LikeRepository, saveRepo repository.SaveRepository, caches ...cache.Cache) *ArticleService {
	s := &ArticleService{repo: repo, categoryRepo: categoryRepo, tagRepo: tagRepo, likeRepo: likeRepo, saveRepo: saveRepo}
	if len(caches) > 0 {
		s.cache = caches[0]
	}
	return s
}

// normalizePage 统一处理分页参数的兜底与上限。
// 抽成私有方法：List 和 ListByAuthor 都要分页，避免复制粘贴。
func normalizePage(page, size int) (int, int) {
	if page < 1 {
		page = 1
	}
	if size < 1 {
		size = 10
	}
	if size > 50 {
		size = 50 // 硬上限，防止一次查太多
	}
	return page, size
}

// toListResponse 把 model 文章列表转成前端需要的分页响应 DTO。
// 也是复用：按分类查和按作者查，转换逻辑完全一样。
func toListResponse(articles []model.Article, total int64, page, size int) *dto.ArticleListResponse {
	items := make([]dto.ArticleListItem, 0, len(articles))
	for i := range articles {
		items = append(items, dto.NewArticleListItem(&articles[i]))
	}
	return &dto.ArticleListResponse{
		Items: items,
		Total: total,
		Page:  page,
		Size:  size,
	}
}

// markLiked 把「当前登录用户是否点赞」标记到每篇文章上。
// 传指针切片，直接改原对象。viewerID=0（未登录）或查询失败时静默跳过，
// 不影响文章列表/详情的主流程——点赞状态只是锦上添花，不该让它拖垮页面。
func (s *ArticleService) markLiked(ctx context.Context, viewerID uint, items []*dto.ArticleListItem) {
	if viewerID == 0 || len(items) == 0 || s.likeRepo == nil {
		return
	}
	ids := make([]uint, 0, len(items))
	for _, it := range items {
		ids = append(ids, it.ID)
	}
	liked, err := s.likeRepo.LikedArticleIDs(ctx, viewerID, ids)
	if err != nil {
		return // 查失败就当都没点赞，不报错
	}
	for _, it := range items {
		it.LikedByMe = liked[it.ID]
	}
}

// markSaved 把「当前登录用户是否收藏」标记到每篇文章上。和 markLiked 完全对称。
func (s *ArticleService) markSaved(ctx context.Context, viewerID uint, items []*dto.ArticleListItem) {
	if viewerID == 0 || len(items) == 0 || s.saveRepo == nil {
		return
	}
	ids := make([]uint, 0, len(items))
	for _, it := range items {
		ids = append(ids, it.ID)
	}
	saved, err := s.saveRepo.SavedArticleIDs(ctx, viewerID, ids)
	if err != nil {
		return // 查失败就当都没收藏，不报错
	}
	for _, it := range items {
		it.SavedByMe = saved[it.ID]
	}
}

// List 获取文章分页列表（可按分类 slug 筛选、按 keyword 全文搜索）。首页/归档/搜索页用。
// viewerID 是当前登录用户 id（AuthOptional 解析，未登录为 0），用来标 liked_by_me / saved_by_me。
func (s *ArticleService) List(ctx context.Context, page, size int, category, keyword string, viewerID uint) (*dto.ArticleListResponse, error) {
	page, size = normalizePage(page, size)

	articles, total, err := s.repo.List(ctx, repository.ArticleQuery{
		Page:         page,
		Size:         size,
		CategorySlug: category,
		Keyword:      keyword,
	})
	if err != nil {
		return nil, err
	}
	resp := toListResponse(articles, total, page, size)
	// 标记当前用户是否点赞 / 收藏
	ptrs := make([]*dto.ArticleListItem, len(resp.Items))
	for i := range resp.Items {
		ptrs[i] = &resp.Items[i]
	}
	s.markLiked(ctx, viewerID, ptrs)
	s.markSaved(ctx, viewerID, ptrs)
	return resp, nil
}

// ListByAuthor 获取某作者的文章分页列表。作者主页用。
// 复用同一套查询与转换，只是多带了 AuthorID 过滤条件。
func (s *ArticleService) ListByAuthor(ctx context.Context, authorID uint, page, size int, viewerID uint) (*dto.ArticleListResponse, error) {
	page, size = normalizePage(page, size)

	articles, total, err := s.repo.List(ctx, repository.ArticleQuery{
		Page:     page,
		Size:     size,
		AuthorID: authorID,
	})
	if err != nil {
		return nil, err
	}
	resp := toListResponse(articles, total, page, size)
	ptrs := make([]*dto.ArticleListItem, len(resp.Items))
	for i := range resp.Items {
		ptrs[i] = &resp.Items[i]
	}
	s.markLiked(ctx, viewerID, ptrs)
	s.markSaved(ctx, viewerID, ptrs)
	return resp, nil
}

// Detail 获取文章详情。viewerID 用来标 liked_by_me / saved_by_me（未登录为 0）。
func (s *ArticleService) Detail(ctx context.Context, id uint, viewerID uint) (*dto.ArticleDetail, error) {
	article, err := s.repo.GetByID(ctx, id)
	if err != nil {
		return nil, err // ErrNotFound 透传，handler 翻译成 404
	}
	d := &dto.ArticleDetail{
		ArticleListItem: dto.NewArticleListItem(article),
		Content:         article.Content, // 详情页才带正文
	}
	if article.Status == "published" {
		if err := s.repo.IncrementViews(ctx, id); err != nil {
			// 浏览量属于统计数据，数据库故障不应让文章正文无法阅读。
			log.Printf("article: increment views for %d failed: %v", id, err)
		} else {
			article.Views++
			d.Views = article.Views
		}
	}
	ptrs := []*dto.ArticleListItem{&d.ArticleListItem}
	s.markLiked(ctx, viewerID, ptrs)
	s.markSaved(ctx, viewerID, ptrs)
	return d, nil
}

// ListSavedByUser 获取当前用户收藏的文章分页列表（「我的收藏」页用）。
// 复用 articleRepo.List 的 SavedByUserID 过滤 + 同样的转换与 liked/saved 标记，
// 所以收藏列表里的每篇文章也会带上 liked_by_me（saved_by_me 自然全是 true）。
func (s *ArticleService) ListSavedByUser(ctx context.Context, userID uint, page, size int) (*dto.ArticleListResponse, error) {
	page, size = normalizePage(page, size)

	articles, total, err := s.repo.List(ctx, repository.ArticleQuery{
		Page:          page,
		Size:          size,
		SavedByUserID: userID,
	})
	if err != nil {
		return nil, err
	}
	resp := toListResponse(articles, total, page, size)
	ptrs := make([]*dto.ArticleListItem, len(resp.Items))
	for i := range resp.Items {
		ptrs[i] = &resp.Items[i]
	}
	s.markLiked(ctx, userID, ptrs)
	s.markSaved(ctx, userID, ptrs)
	return resp, nil
}

// SiteStats 全站统计：已发布文章数、总阅读、总点赞。侧边栏展示用。
func (s *ArticleService) SiteStats(ctx context.Context) (*dto.StatsResponse, error) {
	var cached dto.StatsResponse
	if s.cache != nil && s.cache.Get(ctx, cache.KeyStatsSite, &cached) {
		return &cached, nil
	}
	articles, views, likes, err := s.repo.SiteStats(ctx)
	if err != nil {
		return nil, err
	}
	resp := &dto.StatsResponse{
		Articles: articles,
		Views:    views,
		Likes:    likes,
	}
	if s.cache != nil {
		s.cache.Set(ctx, cache.KeyStatsSite, resp, cache.TTLStats)
	}
	return resp, nil
}

func (s *ArticleService) invalidateReadCaches(ctx context.Context) {
	if s.cache != nil {
		s.cache.Del(ctx, cache.KeyTagsList, cache.KeyCategoriesList, cache.KeyStatsSite, cache.KeyProfile)
	}
}

// Create 发布新文章（admin 调用）。
// 流程：分类 slug→id → 标签 find-or-create → 组装文章 → 校验 → 标记发布 → 落库 → 回查完整详情返回。
func (s *ArticleService) Create(ctx context.Context, authorID uint, req dto.CreateArticleReq) (*dto.ArticleDetail, error) {
	// 1. 分类：前端传 slug，这里转成分类对象拿 id；查不到透传 ErrNotFound（handler 翻 404）
	category, err := s.categoryRepo.GetBySlug(ctx, req.CategorySlug)
	if err != nil {
		return nil, err
	}

	// 2. 标签：前端传名字数组，统一 find-or-create 后拿到标签对象（带 id），供关联
	var tags []model.Tag
	if len(req.Tags) > 0 {
		tags, err = s.tagRepo.FindOrCreateByNames(ctx, req.Tags)
		if err != nil {
			return nil, err
		}
	}

	// 3. 组装文章模型
	article := &model.Article{
		Title:          req.Title,
		Slug:           generateSlug(), // 自动生成唯一 slug，前端不用关心
		Summary:        req.Summary,
		Content:        req.Content,
		Cover:          req.Cover,
		CategoryID:     category.ID,
		AuthorID:       authorID, // 作者 = 当前登录用户
		Tags:           tags,     // GORM Create 时会自动写入 article_tags 中间表
		ReadingMinutes: calcReadingMinutes(req.Content),
	}

	// 4. 校验（标题/正文/分类必填）
	if err := article.Validate(); err != nil {
		return nil, err
	}
	// 5. 按请求的 status 决定是否发布：默认发布；显式传 "draft" 则存为草稿（不调 Publish）。
	//    这样「存草稿」和「发布」走同一个 Create 接口，靠 status 区分。
	if req.Status != "draft" {
		article.Publish() // 设 status=published + PublishedAt=now
	}

	// 6. 落库
	if err := s.repo.Create(ctx, article); err != nil {
		return nil, err
	}
	s.invalidateReadCaches(ctx)

	// 7. 回查一次完整详情（带作者/分类/标签的 Preload），保证返回结构和 GET 详情接口完全一致
	created, err := s.repo.GetByID(ctx, article.ID)
	if err != nil {
		return nil, err
	}
	return &dto.ArticleDetail{
		ArticleListItem: dto.NewArticleListItem(created),
		Content:         created.Content,
	}, nil
}

// ListForManage 管理页：当前作者的全部文章（含草稿），按更新时间倒序。
// 不做分页转换，直接返回列表项数组——管理页数据量小，一次渲染完即可。
func (s *ArticleService) ListForManage(ctx context.Context, authorID uint) ([]dto.ArticleListItem, error) {
	articles, err := s.repo.ListByAuthorAllStatus(ctx, authorID)
	if err != nil {
		return nil, err
	}
	items := make([]dto.ArticleListItem, 0, len(articles))
	for i := range articles {
		items = append(items, dto.NewArticleListItem(&articles[i]))
	}
	return items, nil
}

// Update 编辑文章（admin 调用，只能改自己的）。
// 流程：取文章 → 校验本人 → 分类 slug→id → 标签 find-or-create → 改字段 → 校验 → 落库 → 回查详情。
// 注意：slug / status / published_at 都不动（见 dto.UpdateArticleReq 的注释）。
func (s *ArticleService) Update(ctx context.Context, authorID uint, id uint, req dto.UpdateArticleReq) (*dto.ArticleDetail, error) {
	// 1. 取文章，查不到透传 ErrNotFound（handler 翻 404）
	article, err := s.repo.GetByID(ctx, id)
	if err != nil {
		return nil, err
	}
	// 2. 越权校验：只能改自己的文章。路由层已限 admin，但 admin 之间也不该互改，
	//    这里做第二层防御（当前只有一个 admin，规则先立住）。
	if article.AuthorID != authorID {
		return nil, model.ErrForbidden
	}
	// 3. 分类 slug → id
	category, err := s.categoryRepo.GetBySlug(ctx, req.CategorySlug)
	if err != nil {
		return nil, err
	}
	// 4. 标签 find-or-create
	var tags []model.Tag
	if len(req.Tags) > 0 {
		tags, err = s.tagRepo.FindOrCreateByNames(ctx, req.Tags)
		if err != nil {
			return nil, err
		}
	}
	// 5. 只改允许编辑的字段（slug / status / published_at 不碰）
	article.Title = req.Title
	article.Summary = req.Summary
	article.Content = req.Content
	article.Cover = req.Cover
	article.CategoryID = category.ID
	article.Tags = tags
	article.ReadingMinutes = calcReadingMinutes(req.Content)
	// 5.5 状态切换：req.Status 非空才改，空串保持原状态（兼容 M6 普通编辑）。
	switch req.Status {
	case "draft":
		article.Unpublish() // 退回草稿，清空 published_at
	case "published":
		article.Publish() // 发布；Publish 内部保证只在首次设发布时间
	}
	// 6. 校验标题/正文/分类
	if err := article.Validate(); err != nil {
		return nil, err
	}
	// 7. 落库（repository.Update 内部用事务：替换标签关联 + 更新字段）
	if err := s.repo.Update(ctx, article); err != nil {
		return nil, err
	}
	s.invalidateReadCaches(ctx)
	// 8. 回查完整详情返回，保证和 GET 详情接口结构一致
	updated, err := s.repo.GetByID(ctx, id)
	if err != nil {
		return nil, err
	}
	return &dto.ArticleDetail{
		ArticleListItem: dto.NewArticleListItem(updated),
		Content:         updated.Content,
	}, nil
}

// Delete 删除文章（软删除，admin 只能删自己的）。
func (s *ArticleService) Delete(ctx context.Context, authorID uint, id uint) error {
	article, err := s.repo.GetByID(ctx, id)
	if err != nil {
		return err // ErrNotFound → 404
	}
	if article.AuthorID != authorID {
		return model.ErrForbidden // 越权 → 403
	}
	if err := s.repo.Delete(ctx, id); err != nil {
		return err
	}
	s.invalidateReadCaches(ctx)
	return nil
}

// generateSlug 生成唯一 slug。没有拼音库，用时间戳兜底，保证唯一且 URL 安全。
func generateSlug() string {
	return fmt.Sprintf("article-%d", time.Now().UnixNano())
}

// calcReadingMinutes 按字数估算阅读时长，和前端 Write 页的算法保持一致（每 400 字 1 分钟，向上取整）。
func calcReadingMinutes(content string) int {
	n := utf8.RuneCountInString(content)
	if n == 0 {
		return 1
	}
	m := n / 400
	if n%400 != 0 {
		m++
	}
	if m < 1 {
		m = 1
	}
	return m
}
