// Package cache 提供一层「缓存抽象」，service 层通过它读写 Redis，而不是直接依赖 go-redis。
//
// 为什么不直接在 service 里用 *redis.Client？
//  1. 解耦：service 只认 Cache 接口，将来换 memcached / 内存缓存只改这一个包，service 不动。
//  2. 可降级：Redis 挂了时返回 noopCache（下面定义），所有方法空转，service 自动回源数据库，服务不崩。
//  3. 可测试：单测里传一个内存实现，不用真起 Redis。
package cache

import (
	"context"
	"encoding/json"
	"log"
	"time"

	"github.com/redis/go-redis/v9"
)

// Cache 是缓存能力的抽象。所有方法都「不返回 error 给业务」：
// 缓存只是性能优化，任何缓存操作失败都不该让用户请求失败，所以内部吞掉错误、记日志。
type Cache interface {
	// Get 把 key 对应的值反序列化到 out（out 必须传指针）。
	// 返回 true=命中，false=未命中或出错（两种情况都让 service 去查数据库）。
	Get(ctx context.Context, key string, out interface{}) bool

	// Set 把 value 序列化后写入缓存，ttl 后自动过期（防脏数据永久残留）。
	Set(ctx context.Context, key string, value interface{}, ttl time.Duration)

	// Del 删除一个或多个 key（写操作后让缓存失效用）。
	Del(ctx context.Context, keys ...string)

	// DelPattern 按模式删除匹配的 key（例如 "articles:list:*"）。
	// 内部用 SCAN 迭代而不是 KEYS——KEYS 会阻塞 Redis 单线程，数据多时会卡几秒。
	DelPattern(ctx context.Context, pattern string)
}

// keyPrefix 是本项目所有缓存 key 的统一前缀。
// 为什么需要前缀？如果这个 Redis 实例还被别的项目共用，加前缀能避免 key 重名冲突，
// 也方便 flushdb 时精准只清本项目的 key（按前缀 SCAN）。
const keyPrefix = "blog:"

// prefixed 把业务 key 拼成带前缀的真实 Redis key。
// 例如业务 key "tags:list" → 实际存的是 "blog:tags:list"。
func prefixed(key string) string { return keyPrefix + key }

func KeyRevokedToken(jti string) string {
	return "auth:revoked:" + jti
}

// 缓存 key 常量。为什么集中放在这里？
// 读缓存和写失效要用同一个 key，如果散落在各 service 里手写字符串，
// 一旦拼错（比如 "tag:list" vs "tags:list"），缓存永远命不中、还很难查。
// 统一定义后，读写都引用同一个常量，编译期就能保证一致。
const (
	KeyTagsList       = "tags:list"       // 标签云（带每标签文章数）
	KeyCategoriesList = "categories:list" // 分类列表（带每类文章数）
	KeyStatsSite      = "stats:site"      // 全站统计
	KeyProfile        = "profile"         // 站长资料
)

// 各缓存的过期时间（TTL）。为什么不同数据 TTL 不一样？
// 变化越频繁、对实时性要求越高的数据，TTL 越短；反之越长。
// TTL 的意义：即使失效逻辑漏了，最多脏 TTL 时间后自动恢复，是一道安全网。
const (
	TTLTags       = 10 * time.Minute // 标签：文章增删才变，10 分钟足够
	TTLCategories = 10 * time.Minute // 分类：同上
	TTLStats      = 5 * time.Minute  // 统计：点赞/浏览会变，稍短一点
	TTLProfile    = 5 * time.Minute  // 资料：更新删除失败时，最多 5 分钟回源刷新
)

// redisCache 是基于 go-redis 的真正实现。
type redisCache struct {
	client *redis.Client
}

// New 连接 Redis 并返回一个可用的 Cache。
// 如果启动探活失败（地址错 / 没启动 / 密码错），关闭本次客户端并返回 noopCache。
// 当前进程会继续运行，但不会在每次请求中重复尝试不可用的 Redis。
func New(addr, password string, db int) Cache {
	client := redis.NewClient(&redis.Options{
		DialTimeout:  300 * time.Millisecond,
		ReadTimeout:  300 * time.Millisecond,
		WriteTimeout: 300 * time.Millisecond,
		Addr:         addr,
		Password:     password,
		DB:           db,
	})
	// 用一个带超时的 context 探活：连不上 3 秒就放弃，别卡死启动流程。
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	if err := client.Ping(ctx).Err(); err != nil {
		log.Printf("⚠️ Redis 连接失败，降级为不缓存（直接查库）：%v", err)
		_ = client.Close()
		return &noopCache{}
	}
	log.Println("✅ Redis 连接成功（缓存已启用）")
	return &redisCache{client: client}
}

// Get 命中返回 true 并把数据填进 out；未命中/出错返回 false。
func (c *redisCache) Get(ctx context.Context, key string, out interface{}) bool {
	// .Bytes() 取出原始字节。go-redis 在 key 不存在时返回 redis.Nil 错误，
	// 这里不区分「未命中」和「真出错」——都当未命中，让上层查库，最稳妥。
	data, err := c.client.Get(ctx, prefixed(key)).Bytes()
	if err != nil {
		return false
	}
	// 反序列化失败（比如缓存结构变了、旧数据格式不兼容）也当未命中，
	// 避免把解析不出来的脏数据返回给前端。
	if err := json.Unmarshal(data, out); err != nil {
		return false
	}
	return true
}

// Set 先把 value 序列化成 JSON 再存。为什么用 JSON？
// Redis 存的是字节串，Go 的结构体不能直接塞进去；JSON 是通用、可读、跨语言的选择。
func (c *redisCache) Set(ctx context.Context, key string, value interface{}, ttl time.Duration) {
	data, err := json.Marshal(value)
	if err != nil {
		return // 序列化失败就不写缓存，主流程不受影响
	}
	// 写失败只记日志：缓存写挂了不能让接口报错，大不了这次没缓存、下次再写。
	if err := c.client.Set(ctx, prefixed(key), data, ttl).Err(); err != nil {
		log.Printf("cache: set %s 失败: %v", key, err)
	}
}

// Del 删除多个 key。传入的是业务 key，内部统一加前缀。
func (c *redisCache) Del(ctx context.Context, keys ...string) {
	if len(keys) == 0 {
		return
	}
	full := make([]string, 0, len(keys))
	for _, k := range keys {
		full = append(full, prefixed(k))
	}
	// 数据库已经提交；客户端取消请求不应取消失效操作。独立超时限制重试开销。
	deleteCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), time.Second)
	defer cancel()
	for attempt := 0; attempt < 3; attempt++ {
		if err := c.client.Del(deleteCtx, full...).Err(); err == nil {
			return
		} else {
			log.Printf("cache: del attempt %d failed: %v", attempt+1, err)
		}
		if deleteCtx.Err() != nil {
			return
		}
	}
}

// DelPattern 按通配模式删 key，用 SCAN 分批迭代（默认每批 100 个）。
// 为什么不用 KEYS pattern？KEYS 会一次性遍历整个 Redis 并阻塞主线程，
// key 几十万时会让所有请求卡住几秒；SCAN 是游标的、非阻塞的，生产环境必须用它。
func (c *redisCache) DelPattern(ctx context.Context, pattern string) {
	var cursor uint64
	for {
		keys, next, err := c.client.Scan(ctx, cursor, prefixed(pattern), 100).Result()
		if err != nil {
			log.Printf("cache: scan 失败: %v", err)
			return
		}
		if len(keys) > 0 {
			// 这里直接删全名（Scan 返回的已经是带前缀的真实 key），不要再加前缀。
			_ = c.client.Del(ctx, keys...).Err()
		}
		cursor = next
		if cursor == 0 { // cursor 回到 0 表示遍历完了
			break
		}
	}
}

// noopCache 是空实现：Redis 不可用时 New 会返回它。
// 所有方法都空转 → service 的 Get 永远 false（查库）、Set/Del 无效，
// 从而实现「Redis 挂了服务照常跑，只是没缓存」的优雅降级。
type noopCache struct{}

func (n *noopCache) Get(context.Context, string, interface{}) bool           { return false }
func (n *noopCache) Set(context.Context, string, interface{}, time.Duration) {}
func (n *noopCache) Del(context.Context, ...string)                          {}
func (n *noopCache) DelPattern(context.Context, string)                      {}
