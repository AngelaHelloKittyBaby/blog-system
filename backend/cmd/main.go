package main

import (
	"log"

	"blog/backend/internal/config"
	"blog/backend/internal/database"
	"blog/backend/internal/handler"
	"blog/backend/internal/repository"
	"blog/backend/internal/service"
	"blog/backend/seed"

	"github.com/gin-gonic/gin"
)

func main() {
	// 1. 配置
	cfg, err := config.Load()
	if err != nil {
		log.Fatalf("加载配置失败: %v", err)
	}

	// 2. 数据库
	db, err := database.Connect(cfg)
	if err != nil {
		log.Fatalf("连接数据库失败: %v", err)
	}
	if err := database.Migrate(db); err != nil {
		log.Fatalf("迁移失败: %v", err)
	}

	// 3. 种子导入：表空时一次性灌入前端 data.js 的演示数据（幂等，不会重复导入）
	seed.Run(db)

	// 4. 依赖装配：从里往外 new，每层只依赖下一层的接口
	//    这就是「依赖注入容器」的手工版，项目不大时不需要引入框架
	articleRepo := repository.NewArticleRepository(db)        // 数据层
	categoryRepo := repository.NewCategoryRepository(db)
	authorRepo := repository.NewAuthorRepository(db)
	tagRepo := repository.NewTagRepository(db)

	articleSvc := service.NewArticleService(articleRepo)                       // 业务层
	categorySvc := service.NewCategoryService(categoryRepo, articleRepo)       // 分类统计复用文章 repo
	authorSvc := service.NewAuthorService(authorRepo, articleRepo)             // 作者统计复用文章 repo
	tagSvc := service.NewTagService(tagRepo)
	profileSvc := service.NewProfileService(authorRepo, articleRepo)           // 站长资料复用作者+文章 repo

	articleHandler := handler.NewArticleHandler(articleSvc)   // HTTP 层
	categoryHandler := handler.NewCategoryHandler(categorySvc)
	authorHandler := handler.NewAuthorHandler(authorSvc, articleSvc) // 作者文章复用文章 service
	statsHandler := handler.NewStatsHandler(articleSvc)
	tagHandler := handler.NewTagHandler(tagSvc)
	profileHandler := handler.NewProfileHandler(profileSvc)

	// 4. Gin 引擎
	if cfg.IsDev() {
		gin.SetMode(gin.DebugMode)
	} else {
		gin.SetMode(gin.ReleaseMode)
	}
	r := gin.New()
	r.Use(gin.Logger())
	r.Use(gin.Recovery())

	// 5. 路由
	r.GET("/api/health", func(c *gin.Context) {
		c.JSON(200, gin.H{"code": 0, "message": "ok", "data": gin.H{"env": cfg.AppEnv}})
	})
	// 文章
	r.GET("/api/articles", articleHandler.List)        // 列表（支持 ?category=&page=&size=）
	r.GET("/api/articles/:id", articleHandler.Detail)  // 详情

	// 分类
	r.GET("/api/categories", categoryHandler.List)     // 分类列表（带每类文章数）

	// 作者
	r.GET("/api/authors", authorHandler.List)                  // 作者列表
	r.GET("/api/authors/:id", authorHandler.Detail)            // 作者详情
	r.GET("/api/authors/:id/articles", authorHandler.Articles) // 某作者的文章

	// 统计
	r.GET("/api/stats", statsHandler.Site)              // 全站统计

	// 标签
	r.GET("/api/tags", tagHandler.List)                 // 标签列表（带文章数，按热度倒序）

	// 站长资料
	r.GET("/api/profile", profileHandler.Get)           // 首页/侧栏自我介绍卡片

	// 6. 启动
	log.Printf("服务启动: http://localhost:%s", cfg.Port)
	if err := r.Run(":" + cfg.Port); err != nil {
		log.Fatalf("启动失败: %v", err)
	}
}
