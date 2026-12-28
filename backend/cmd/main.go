package main

import (
	"context"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"blog/backend/internal/cache"
	"blog/backend/internal/config"
	"blog/backend/internal/database"
	"blog/backend/internal/handler"
	"blog/backend/internal/middleware"
	"blog/backend/internal/repository"
	"blog/backend/internal/service"
	"blog/backend/pkg/jwt"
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
	// 保证存在一个可登录的管理员（把 seed 里的占位密码换成真实 bcrypt 哈希），幂等
	seed.EnsureAdmin(db, cfg.IsDev(), cfg.BootstrapAdminUsername, cfg.BootstrapAdminPassword)
	cacheStore := cache.New(cfg.RedisAddr, cfg.RedisPassword, cfg.RedisDB)

	// 4. 依赖装配：从里往外 new，每层只依赖下一层的接口
	//    这就是「依赖注入容器」的手工版，项目不大时不需要引入框架
	articleRepo := repository.NewArticleRepository(db) // 数据层
	categoryRepo := repository.NewCategoryRepository(db)
	authorRepo := repository.NewAuthorRepository(db)
	tagRepo := repository.NewTagRepository(db)
	userRepo := repository.NewUserRepository(db) // 认证用的用户数据访问
	likeRepo := repository.NewLikeRepository(db) // 点赞：文章列表/详情标记 liked_by_me 用
	saveRepo := repository.NewSaveRepository(db) // 收藏：标记 saved_by_me + 我的收藏列表用

	jwtMgr := jwt.New(cfg.JWTSecret, cfg.JWTExpireHours) // token 签发/校验

	articleSvc := service.NewArticleService(articleRepo, categoryRepo, tagRepo, likeRepo, saveRepo, cacheStore) // 业务层：创建文章需查分类+处理标签
	categorySvc := service.NewCategoryService(categoryRepo, articleRepo, cacheStore)                            // 分类统计复用文章 repo
	authorSvc := service.NewAuthorService(authorRepo, articleRepo)                                              // 作者统计复用文章 repo
	tagSvc := service.NewTagService(tagRepo, cacheStore)
	profileSvc := service.NewProfileService(authorRepo, articleRepo, cacheStore) // 站长资料复用作者+文章 repo
	authSvc := service.NewAuthService(userRepo, jwtMgr, cacheStore)              // 注册/登录/me

	articleHandler := handler.NewArticleHandler(articleSvc) // HTTP 层
	categoryHandler := handler.NewCategoryHandler(categorySvc)
	authorHandler := handler.NewAuthorHandler(authorSvc, articleSvc) // 作者文章复用文章 service
	statsHandler := handler.NewStatsHandler(articleSvc)
	tagHandler := handler.NewTagHandler(tagSvc)
	profileHandler := handler.NewProfileHandler(profileSvc)
	authHandler := handler.NewAuthHandler(authSvc)

	// 评论：发表前要校验文章存在，所以注入 articleRepo
	commentRepo := repository.NewCommentRepository(db)
	commentSvc := service.NewCommentService(commentRepo, articleRepo, cacheStore)
	commentHandler := handler.NewCommentHandler(commentSvc)

	// 点赞：toggle 前要校验文章存在，所以注入 articleRepo
	likeSvc := service.NewLikeService(likeRepo, articleRepo, cacheStore)
	likeHandler := handler.NewLikeHandler(likeSvc)

	// 收藏：toggle 前同样校验文章存在
	saveSvc := service.NewSaveService(saveRepo, articleRepo)
	saveHandler := handler.NewSaveHandler(saveSvc)

	// 留言板：不归属文章，只需 messageRepo 自身
	messageRepo := repository.NewMessageRepository(db)
	messageSvc := service.NewMessageService(messageRepo)
	messageHandler := handler.NewMessageHandler(messageSvc)

	// 文件上传（头像）：无 service，逻辑内聚在 handler
	uploadHandler := handler.NewUploadHandler()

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
	r.GET("/api/articles", middleware.AuthOptional(jwtMgr, cacheStore), articleHandler.List)       // 列表（可选鉴权：登录用户能看到自己是否点赞）
	r.GET("/api/articles/:id", middleware.AuthOptional(jwtMgr, cacheStore), articleHandler.Detail) // 详情（可选鉴权：作者本人可看自己的草稿）
	// 写操作（仅 admin）：单独分组挂 AuthRequired + AdminRequired，不影响上面公开的 GET
	adminGroup := r.Group("/api")
	adminGroup.Use(middleware.AuthRequired(jwtMgr, cacheStore), middleware.AdminRequired())
	adminGroup.POST("/articles", articleHandler.Create)           // 发布新文章
	adminGroup.GET("/articles/manage", articleHandler.ManageList) // 我的文章列表（含草稿）
	adminGroup.PUT("/articles/:id", articleHandler.Update)        // 编辑文章
	adminGroup.DELETE("/articles/:id", articleHandler.Delete)     // 删除文章（软删）

	// 分类
	r.GET("/api/categories", categoryHandler.List) // 分类列表（带每类文章数）

	// 作者
	r.GET("/api/authors", authorHandler.List)                                                               // 作者列表
	r.GET("/api/authors/:id", authorHandler.Detail)                                                         // 作者详情
	r.GET("/api/authors/:id/articles", middleware.AuthOptional(jwtMgr, cacheStore), authorHandler.Articles) // 某作者的文章（可选鉴权：标 liked_by_me）

	// 统计
	r.GET("/api/stats", statsHandler.Site) // 全站统计

	// 标签
	r.GET("/api/tags", tagHandler.List) // 标签列表（带文章数，按热度倒序）

	// 站长资料
	r.GET("/api/profile", profileHandler.Get) // 首页/侧栏自我介绍卡片

	// 认证（公开接口，无需登录）
	authPublic := r.Group("/api/auth")
	authPublic.Use(middleware.RateLimit(10, time.Minute))
	authPublic.POST("/register", authHandler.Register) // 每个 IP 每分钟最多 10 次
	authPublic.POST("/login", authHandler.Login)       // 每个 IP 每分钟最多 10 次
	authPublic.POST("/logout", authHandler.Logout)
	// 认证（需登录）：整个 /api/auth 分组里只有 /me 需要鉴权，
	// 单独建一个挂了 AuthRequired 的分组，避免影响上面的公开接口
	authGroup := r.Group("/api/auth")
	authGroup.Use(middleware.AuthRequired(jwtMgr, cacheStore))
	authGroup.GET("/me", authHandler.Me) // 获取当前登录用户信息

	// 评论：列表公开；发表 / 删除需登录（删除还要求是作者本人或 admin，service 里校验）
	r.GET("/api/articles/:id/comments", commentHandler.List)
	commentAuth := r.Group("/api")
	commentAuth.Use(middleware.AuthRequired(jwtMgr, cacheStore))
	commentAuth.POST("/articles/:id/comments", commentHandler.Create) // 发表评论 / 回复
	commentAuth.DELETE("/comments/:id", commentHandler.Delete)        // 删除评论（本人/admin）

	// 点赞：切换点赞需登录（列表/详情的 liked_by_me 靠上面公开路由挂的 AuthOptional）
	likeAuth := r.Group("/api")
	likeAuth.Use(middleware.AuthRequired(jwtMgr, cacheStore))
	likeAuth.POST("/articles/:id/like", likeHandler.Toggle) // 点赞 / 取消点赞

	// 收藏：切换收藏 + 我的收藏列表，都需登录
	// （列表/详情的 saved_by_me 同样靠公开路由的 AuthOptional 标记）
	saveAuth := r.Group("/api")
	saveAuth.Use(middleware.AuthRequired(jwtMgr, cacheStore))
	saveAuth.POST("/articles/:id/save", saveHandler.Toggle)      // 收藏 / 取消收藏
	saveAuth.GET("/articles/me/saved", articleHandler.ListSaved) // 我的收藏列表

	// 留言板：列表公开；发表 / 删除需登录（删除还要求是作者本人或 admin，service 里校验）
	r.GET("/api/messages", messageHandler.List)
	messageAuth := r.Group("/api")
	messageAuth.Use(middleware.AuthRequired(jwtMgr, cacheStore))
	messageAuth.POST("/messages", messageHandler.Create)       // 发表留言 / 回复
	messageAuth.DELETE("/messages/:id", messageHandler.Delete) // 删除留言（本人/admin）

	// 静态资源：用户上传的头像等，通过 /uploads 访问（对应本地 ./uploads 目录）
	r.Static("/uploads", "./uploads")

	// 文件上传（需登录）：头像上传，返回可访问的 URL
	uploadAuth := r.Group("/api")
	uploadAuth.Use(middleware.AuthRequired(jwtMgr, cacheStore))
	uploadAuth.POST("/upload/avatar", uploadHandler.Avatar)
	uploadAuth.POST("/upload/cover", uploadHandler.Cover)
	uploadAuth.POST("/upload/music", uploadHandler.Music)

	// 个人资料编辑（需登录）：当前用户编辑自己的可编辑字段，返回更新后的用户信息
	profileAuth := r.Group("/api")
	profileAuth.Use(middleware.AuthRequired(jwtMgr, cacheStore))
	profileAuth.PUT("/profile/me", authHandler.UpdateMe)

	// 6. 启动 HTTP Server。使用 http.Server 便于处理信号和优雅关机。
	log.Printf("服务启动: http://localhost:%s", cfg.Port)
	srv := &http.Server{
		Addr:              ":" + cfg.Port,
		Handler:           r,
		ReadHeaderTimeout: 10 * time.Second,
		ReadTimeout:       30 * time.Second,
		WriteTimeout:      30 * time.Second,
		IdleTimeout:       60 * time.Second,
	}

	serverErr := make(chan error, 1)
	go func() {
		if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			serverErr <- err
		}
	}()

	quit := make(chan os.Signal, 1)
	signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)
	select {
	case err := <-serverErr:
		log.Fatalf("启动失败: %v", err)
	case sig := <-quit:
		log.Printf("收到 %s，开始关机", sig)
	}

	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := srv.Shutdown(shutdownCtx); err != nil {
		log.Printf("HTTP 服务关闭超时: %v", err)
	}
	if sqlDB, err := db.DB(); err == nil {
		if err := sqlDB.Close(); err != nil {
			log.Printf("数据库连接池关闭失败: %v", err)
		}
	}
	log.Println("服务已关闭")
}
