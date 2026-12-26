package database

import (
	"fmt"
	"log"
	"time"

	"blog/backend/internal/config"
	"blog/backend/internal/model"
	"gorm.io/driver/mysql"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

// Connect 建立 MySQL 连接并配置连接池。
// 参数 cfg 是 *config.Config，包含了 DBHost/DBPassword 等所有连接信息。
// 返回值 (*gorm.DB, error)：调用方拿到 DB 实例后就能跑查询。
//
// 为什么返回 error 而不是 log.Fatal 在这里崩？
// 因为 main.go 决定了"启动失败要不要崩"——database 包只负责"连接失败就告诉调用方"，
// 职责单一，更容易单测（单测时可以 mock 这个函数）。
func Connect(cfg *config.Config) (*gorm.DB, error) {
	gormLogger := logger.Default
	if cfg.IsDev() {
		gormLogger = logger.Default.LogMode(logger.Info)
	} else {
		gormLogger = logger.Default.LogMode(logger.Warn)
	}
	// 打开连接。mysql.Open(cfg.DSN()) 就是拼接好的 DSN 字符串。
	// gorm.Config 传入自定义 Logger，还可以传 DisableAutomaticPing 等选项。
	db, err := gorm.Open(mysql.Open(cfg.DSN()), &gorm.Config{
		Logger: gormLogger,
	})
	if err != nil {
		// %w 是 Go 1.13+ 的错误包装动词，保留原始错误链。
		// 这样以后调用方可以 errors.Is(err, gorm.ErrInvalidDB) 追溯根因。
		return nil, fmt.Errorf("连接 MySQL 失败: %w", err)
	}

	// GORM 返回的 *gorm.DB 内部已经封装了 database/sql 的连接池，
	// 通过 db.DB() 拿到底层 *sql.DB 来配置连接池参数。
	sqlDB, err := db.DB()
	if err != nil {
		return nil, fmt.Errorf("获取底层 sql.DB 失败: %w", err)
	}

	// 配置连接池参数。
	sqlDB.SetMaxOpenConns(100)                // 空闲连接保留上限（防止长时间空闲后被 MySQL 服务端断开）
	sqlDB.SetMaxIdleConns(10)                 // 最大并发连接数（超过则排队，保护 MySQL 不被打爆）
	sqlDB.SetConnMaxLifetime(5 * time.Minute) // 单个连接的最长存活时间，超时自动回收（MySQL 默认会断长时间闲置连接）
	log.Println("✅ 数据库连接成功")
	return db, nil
}

// Migrate 根据 model 包里的结构体自动同步表结构。
// 开发期用 AutoMigrate：对比模型和数据库现有表，有差异就 ALTER TABLE。
// 生产环境建议换成 SQL 迁移脚本（golang-migrate 或 goose），但 AutoMigrate 在 MVP 阶段很方便。
//
// 每加一个新模型（Article / Category / Comment ...），
// 就在 Migrate 函数里追加一行 &model.Xxx{}。
func Migrate(db *gorm.DB) error {
	// &model.User{} 传的是指针实例，GORM 用它反射出 User 结构体的字段来推断列结构。
	if err := db.AutoMigrate(
		&model.User{},
		&model.Category{},
		&model.Tag{},
		&model.Article{},
		&model.ArticleTag{},
		&model.Comment{},
		&model.ArticleLike{},
		&model.ArticleSave{},
		&model.Message{},
	); err != nil {
		return fmt.Errorf("迁移 User 失败: %w", err)
	}
	log.Println("✅ 数据库表已同步（users / categories / tags / articles / article_tags / comments / article_likes / article_saves / messages）")
	return nil
}
