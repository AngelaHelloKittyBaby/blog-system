package config

import (
	"fmt"
	"os"
	"strconv"

	"github.com/joho/godotenv"
)

type Config struct {
	AppEnv                 string `env:"APP_ENV"`
	Port                   string `env:"PORT"`
	DBHost                 string `env:"DB_HOST"`
	DBPort                 string `env:"DB_PORT"`
	DBUser                 string `env:"DB_USER"`
	DBPassword             string `env:"DB_PASSWORD"`
	DBName                 string `env:"DB_NAME"`
	JWTSecret              string `env:"JWT_SECRET"`
	JWTExpireHours         int    `env:"JWT_EXPIRE_HOURS"` // token 有效期（小时），<=0 时内部默认 72h
	UploadDir              string `env:"UPLOAD_DIR"`
	RedisAddr              string `env:"REDIS_ADDR"`     // Redis 地址，如 127.0.0.1:6379
	RedisPassword          string `env:"REDIS_PASSWORD"` // Redis 密码，无密码留空
	RedisDB                int    `env:"REDIS_DB"`       // Redis 逻辑库号，默认 0
	BootstrapAdminUsername string `env:"BOOTSTRAP_ADMIN_USERNAME"`
	BootstrapAdminPassword string `env:"BOOTSTRAP_ADMIN_PASSWORD"`
}

func getEnv(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

// getEnvInt 读一个整数环境变量，解析失败或为空时用 fallback。
// 专门给 JWT_EXPIRE_HOURS 这类数值配置用，避免 .env 写错导致启动直接崩。
func getEnvInt(key string, fallback int) int {
	v := os.Getenv(key)
	if v == "" {
		return fallback
	}
	n, err := strconv.Atoi(v)
	if err != nil {
		return fallback
	}
	return n
}

func Load() (*Config, error) {
	_ = godotenv.Load()
	cfg := &Config{
		AppEnv:                 getEnv("APP_ENV", "dev"),
		Port:                   getEnv("PORT", "8080"),
		DBHost:                 getEnv("DB_HOST", "127.0.0.1"),
		DBPort:                 getEnv("DB_PORT", "3306"),
		DBUser:                 getEnv("DB_USER", "root"),
		DBPassword:             getEnv("DB_PASSWORD", ""),
		DBName:                 getEnv("DB_NAME", "blog"),
		JWTSecret:              getEnv("JWT_SECRET", ""),
		JWTExpireHours:         getEnvInt("JWT_EXPIRE_HOURS", 168), // 默认 168 小时（7 天）
		UploadDir:              getEnv("UPLOAD_DIR", "uploads"),
		RedisAddr:              getEnv("REDIS_ADDR", "127.0.0.1:6379"),
		RedisPassword:          getEnv("REDIS_PASSWORD", ""),
		RedisDB:                getEnvInt("REDIS_DB", 0),
		BootstrapAdminUsername: getEnv("BOOTSTRAP_ADMIN_USERNAME", ""),
		BootstrapAdminPassword: getEnv("BOOTSTRAP_ADMIN_PASSWORD", ""),
	}
	if cfg.JWTSecret == "" {
		return nil, fmt.Errorf("JWT_SECRET is empty")
	}
	if !cfg.IsDev() {
		if len(cfg.JWTSecret) < 32 || cfg.JWTSecret == "please_change_this_secret" || cfg.JWTSecret == "replace_with_a_private_random_secret_at_least_32_chars" {
			return nil, fmt.Errorf("JWT_SECRET must be at least 32 characters in non-dev environments")
		}
		if (cfg.BootstrapAdminUsername == "") != (cfg.BootstrapAdminPassword == "") {
			return nil, fmt.Errorf("BOOTSTRAP_ADMIN_USERNAME and BOOTSTRAP_ADMIN_PASSWORD must be set together")
		}
		if cfg.BootstrapAdminPassword != "" && len(cfg.BootstrapAdminPassword) < 12 {
			return nil, fmt.Errorf("BOOTSTRAP_ADMIN_PASSWORD must be at least 12 characters")
		}
	}
	return cfg, nil
}
func (c *Config) IsDev() bool {
	return c.AppEnv == "dev"
}

func (c *Config) DSN() string {
	return fmt.Sprintf("%s:%s@tcp(%s:%s)/%s?charset=utf8mb4&parseTime=True&loc=Local",
		c.DBUser, c.DBPassword, c.DBHost, c.DBPort, c.DBName)
}
