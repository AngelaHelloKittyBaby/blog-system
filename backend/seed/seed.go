// Package seed 负责把前端 data.js 里的种子数据一次性导入数据库。
//
// 设计要点：
// 1. 幂等：只有当 articles 表为空时才导入，重复启动不会产生重复数据
// 2. 导入顺序：先建分类、作者、标签（被引用方），再建文章（引用方）
// 3. 文章正文 content 存的是前端「结构化内容块」的 JSON 字符串，
//    前端拿到后 JSON.parse 即可渲染，无需引入 Markdown 解析器
package seed

import (
	"encoding/json"
	"log"
	"time"

	"blog/backend/internal/model"

	"gorm.io/gorm"
)

// block 对应前端 data.js 里的一个内容块：{t, v, lang, items}
type block struct {
	T     string   `json:"t"`
	V     string   `json:"v,omitempty"`
	Lang  string   `json:"lang,omitempty"`
	Items []string `json:"items,omitempty"`
}

// 下面几个辅助函数让构造内容块更简洁，不用每次写完整结构体字面量
func p(v string) block    { return block{T: "p", V: v} }
func h2(v string) block   { return block{T: "h2", V: v} }
func quote(v string) block { return block{T: "quote", V: v} }
func code(lang, v string) block { return block{T: "code", Lang: lang, V: v} }
func ul(items ...string) block { return block{T: "ul", Items: items} }

// toContent 把一组内容块序列化成 JSON 字符串，作为文章正文存入数据库。
func toContent(blocks ...block) string {
	b, err := json.Marshal(blocks)
	if err != nil {
		log.Printf("序列化内容块失败: %v", err)
		return ""
	}
	return string(b)
}

// IMG 与前端保持一致：用文生图接口生成封面图
const IMG = "https://coresg-normal.trae.ai/api/ide/v1/text_to_image?prompt="

// Run 执行种子导入。幂等：表里已有文章则直接跳过。
func Run(db *gorm.DB) {
	var count int64
	db.Model(&model.Article{}).Count(&count)
	if count > 0 {
		log.Println("ℹ️  检测到已有文章数据，跳过种子导入（如需重新导入请先 TRUNCATE 相关表）")
		return
	}

	if err := seedCategories(db); err != nil {
		log.Fatalf("导入分类失败: %v", err)
	}
	if err := seedAuthors(db); err != nil {
		log.Fatalf("导入作者失败: %v", err)
	}
	if err := seedTags(db); err != nil {
		log.Fatalf("导入标签失败: %v", err)
	}
	if err := seedArticles(db); err != nil {
		log.Fatalf("导入文章失败: %v", err)
	}
	log.Println("✅ 种子数据导入完成")
}

// ----------------------------------------------------------------------------
// 分类
// ----------------------------------------------------------------------------

func seedCategories(db *gorm.DB) error {
	// 前端 categories 列表里「全部文章」是 UI 占位，不是真实分类，这里跳过
	cats := []model.Category{
		{Name: "Go 语言", Slug: "go", Sort: 1},
		{Name: "Java", Slug: "java", Sort: 2},
		{Name: "Python", Slug: "python", Sort: 3},
		{Name: "MySQL", Slug: "mysql", Sort: 4},
		{Name: "Redis", Slug: "redis", Sort: 5},
		{Name: "前端开发", Slug: "frontend", Sort: 6},
		{Name: "算法与数据结构", Slug: "algorithm", Sort: 7},
		{Name: "AI 与大模型", Slug: "ai", Sort: 8},
		{Name: "后端开发", Slug: "docker", Sort: 9},
	}
	return db.Create(&cats).Error
}

// ----------------------------------------------------------------------------
// 作者
// ----------------------------------------------------------------------------

func seedAuthors(db *gorm.DB) error {
	// PasswordHash 先放占位，登录功能（M3）才会真正用 bcrypt 生成
	authors := []model.User{
		{
			Username: "angela", PasswordHash: "placeholder",
			Nickname: "AngelaHelloKittyBaby", Avatar: "/avatar.jpg?v=2",
			Identity: "全栈开发者 · 技术写作者",
			Bio:      "相信代码可以改变世界。这里记录我在工程实践中的思考、踩坑与沉淀，愿每一篇文字都能帮你少走一段弯路。",
			Email:    "angela@hello-kitty.dev",
			Role:     "admin",
			Following: 128, Followers: 3628,
			TechStack: []string{"Go", "React", "Java", "MySQL", "Redis", "Python"},
			Focus:     []string{"分布式架构", "性能优化", "AI 应用"},
		},
		{
			Username: "luna", PasswordHash: "placeholder",
			Nickname: "Luna月野兔",
			Identity: "前端工程师 · 二次元爱好者",
			Bio:      "热爱一切粉粉嫩嫩的前端技术，Vue 与 CSS 爱好者，平时写写组件库，也写写小demo。",
			Following: 86, Followers: 2140,
		},
		{
			Username: "chenmo", PasswordHash: "placeholder",
			Nickname: "沉默的代码",
			Identity: "后端架构师 · 开源贡献者",
			Bio:      "十年后端老兵，专注高并发架构与微服务治理，喜欢把复杂的系统讲简单。",
			Following: 52, Followers: 1876,
		},
		{
			Username: "xiaoyu", PasswordHash: "placeholder",
			Nickname: "小鱼同学",
			Identity: "AI 算法工程师 · 在读博士",
			Bio:      "在读博士，天天和 Transformer 打交道，喜欢用最通俗的话讲清楚最复杂的模型。",
			Following: 203, Followers: 5210,
		},
		{
			Username: "mike", PasswordHash: "placeholder",
			Nickname: "麦克的技术笔记",
			Identity: "全栈开发者 · 独立博主",
			Bio:      "独立开发者，喜欢折腾各种技术栈与工具链，热衷于把踩过的坑整理成笔记。",
			Following: 74, Followers: 1290,
		},
	}
	return db.Create(&authors).Error
}

// ----------------------------------------------------------------------------
// 标签
// ----------------------------------------------------------------------------

func seedTags(db *gorm.DB) error {
	// 收集所有文章里出现过的标签，去重后一次性导入
	// slug 暂时直接用 name（标签一般只按名字展示，不进 URL）
	names := []string{
		"Go", "后端", "架构", "MySQL", "性能优化", "React", "前端",
		"Python", "AI", "LLM", "Redis", "分布式", "Java", "并发",
		"算法", "DP", "RAG", "向量检索", "Vue", "响应式", "微服务",
		"Transformer", "Docker", "DevOps", "全栈", "CSS", "布局",
	}
	tags := make([]model.Tag, 0, len(names))
	for _, n := range names {
		tags = append(tags, model.Tag{Name: n, Slug: n})
	}
	return db.Create(&tags).Error
}

// ----------------------------------------------------------------------------
// 文章
// ----------------------------------------------------------------------------

// mustParseDate 把 "2026-05-18" 解析成 *time.Time；解析失败返回 nil
func mustParseDate(s string) *time.Time {
	t, err := time.Parse("2006-01-02", s)
	if err != nil {
		return nil
	}
	return &t
}

func seedArticles(db *gorm.DB) error {
	// 建好查找表：名字 → ID，给文章填外键用
	var categories []model.Category
	db.Find(&categories)
	catByName := make(map[string]uint, len(categories))
	for _, c := range categories {
		catByName[c.Name] = c.ID
	}

	var authors []model.User
	db.Find(&authors)
	userByName := make(map[string]uint, len(authors))
	for _, u := range authors {
		userByName[u.Username] = u.ID
	}

	var tags []model.Tag
	db.Find(&tags)
	tagByName := make(map[string]model.Tag, len(tags))
	for _, t := range tags {
		tagByName[t.Name] = t
	}

	// 每篇文章的 tags 先转成 model.Tag 切片，GORM Create 时会自动维护 article_tags 中间表
	pickTags := func(names ...string) []model.Tag {
		out := make([]model.Tag, 0, len(names))
		for _, n := range names {
			if t, ok := tagByName[n]; ok {
				out = append(out, t)
			}
		}
		return out
	}

	articles := []model.Article{
		{
			Title: "从零构建一个高性能 Go Web 服务",
			Slug:  "go-web-service",
			Summary: "深入理解 Go HTTP 服务的架构设计、并发模型与性能优化，带你构建真正能扛住流量的生产级 Web 服务。",
			Cover: IMG + "minimal%20flat%20illustration%20of%20interconnected%20blue%20server%20nodes%20and%20glowing%20network%20lines%2C%20clean%20modern%20technology%20background&image_size=landscape_4_3",
			CategoryID: catByName["Go 语言"], AuthorID: userByName["angela"],
			Tags: pickTags("Go", "后端", "架构"),
			Status: "published", Pinned: true, ReadingMinutes: 14, Views: 2480, Likes: 186,
			PublishedAt: mustParseDate("2026-05-18"),
			Content: toContent(
				p("Go 语言凭借极简的语法、原生的并发支持和出色的运行时性能，已经成为构建高并发后端服务的主流选择。这篇文章会从最朴素的一个 HTTP 服务出发，逐步拆解它在生产环境中需要面对的问题。"),
				h2("为什么是 Go"),
				p("相比传统语言，Go 的优势在于「简单」和「可预测」。没有复杂的继承体系，没有漫长的编译时间，goroutine 让并发编程的入门门槛大幅降低，而 GC 的持续优化也让延迟变得可控。"),
				h2("一个最小可用的 HTTP 服务"),
				p("标准库 net/http 已经足够强大，很多时候你并不需要引入任何框架。下面是一个具备优雅关闭能力的服务骨架："),
				code("go", `func main() {
	mux := http.NewServeMux()
	mux.HandleFunc("/healthz", func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte("ok"))
	})

	srv := &http.Server{
		Addr:         ":8080",
		Handler:      mux,
		ReadTimeout:  5 * time.Second,
		WriteTimeout: 10 * time.Second,
	}

	go func() {
		if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatalf("listen: %v", err)
		}
	}()

	quit := make(chan os.Signal, 1)
	signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)
	<-quit

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	_ = srv.Shutdown(ctx)
}`),
				h2("并发模型：Goroutine 与 Channel"),
				p("Go 的并发哲学是「不要通过共享内存来通信，而要通过通信来共享内存」。理解这句话，才能写出没有数据竞争的代码。"),
				ul("用 channel 传递数据所有权，而不是到处加锁", "为每个请求设置超时，避免 goroutine 泄漏", "用 context 贯穿调用链，实现级联取消"),
				quote("并发不是并行。并发是一种结构，并行是一种执行方式。"),
				h2("性能优化清单"),
				ul("复用对象，减少 GC 压力（sync.Pool）", "合理设置连接池与超时时间", "用 pprof 定位真实瓶颈，而不是凭感觉优化"),
			),
		},
		{
			Title: "MySQL 索引优化：从原理到实践",
			Slug:  "mysql-index",
			Summary: "一篇文章掌握 B+Tree 索引、执行计划与慢查询优化，解决真实业务中那些「明明建了索引却依然很慢」的问题。",
			Cover: IMG + "minimal%20flat%20illustration%20of%20a%20glowing%20teal%20database%20cylinder%20with%20tree%20index%20structure%2C%20clean%20modern%20background&image_size=landscape_4_3",
			CategoryID: catByName["MySQL"], AuthorID: userByName["angela"],
			Tags: pickTags("MySQL", "性能优化"),
			Status: "published", Pinned: true, ReadingMinutes: 12, Views: 1892, Likes: 124,
			PublishedAt: mustParseDate("2026-04-27"),
			Content: toContent(
				p("很多同学遇到过这样的情况：明明给字段建了索引，查询却依然走全表扫描。要弄清楚原因，必须回到索引的底层数据结构。"),
				h2("B+Tree 的结构"),
				p("InnoDB 使用 B+Tree 作为索引结构。所有数据都存储在叶子节点，叶子节点之间用双向链表相连，这使得范围查询非常高效。"),
				code("sql", `-- 在 name 上建立二级索引
ALTER TABLE users ADD INDEX idx_name (name);

-- 命中索引
SELECT id, name FROM users WHERE name = 'Angela';

-- 索引失效：对索引列做函数运算
SELECT * FROM users WHERE DATE(created_at) = '2026-04-27';`),
				h2("用执行计划看清真相"),
				p("EXPLAIN 是我们排查慢查询的第一工具，重点关注 type、key 和 rows 三列。"),
				code("sql", `EXPLAIN SELECT * FROM orders
WHERE user_id = 10086 AND status = 1
ORDER BY created_at DESC
LIMIT 20;`),
				h2("最常见的失效场景"),
				ul("索引列参与计算或函数运算", "隐式类型转换（字符串列传了数字）", "前导模糊查询 LIKE '%xx'", "复合索引未遵守最左前缀原则"),
				quote("优化的第一步永远是测量，而不是猜测。"),
				h2("优化建议"),
				ul("优先使用覆盖索引，减少回表", "把区分度高的列放在复合索引左侧", "用慢查询日志 + pt-query-digest 定期体检"),
			),
		},
		{
			Title: "React 状态管理的最佳实践",
			Slug:  "react-state",
			Summary: "对比 Context、Zustand 与 Redux，结合真实场景聊聊不同规模的项目应该如何选择状态管理方案。",
			Cover: IMG + "minimal%20flat%20illustration%20of%20interconnected%20pastel%20purple%20ui%20component%20blocks%2C%20clean%20modern%20background&image_size=landscape_4_3",
			CategoryID: catByName["前端开发"], AuthorID: userByName["angela"],
			Tags: pickTags("React", "前端"),
			Status: "published", ReadingMinutes: 9, Views: 1560, Likes: 98,
			PublishedAt: mustParseDate("2026-04-12"),
			Content: toContent(
				p("状态管理是 React 项目里最容易「用力过猛」的地方。很多团队在项目初期就引入了重型方案，结果只是管理了一个弹窗开关的可见性。"),
				h2("三种方案对比"),
				ul("Context：适合低频更新的全局数据（主题、用户信息）", "Zustand：极简 API，适合绝大多数中小型应用", "Redux：生态成熟，适合大型团队与复杂交互"),
				h2("当 Context 就够了"),
				p("如果只是想在组件树里共享主题或语言，Context 完全够用，无需引入任何库："),
				code("jsx", `const ThemeContext = createContext('dark')

function App() {
  return (
    <ThemeContext.Provider value="dark">
      <Layout />
    </ThemeContext.Provider>
  )
}`),
				h2("Zustand 的极简哲学"),
				code("js", `import { create } from 'zustand'

const useStore = create((set) => ({
  count: 0,
  inc: () => set((s) => ({ count: s.count + 1 }))
})`),
				p("选型的核心不是「哪个最先进」，而是「哪个最匹配当前团队的复杂度」。方案越重，抽象成本越高。"),
			),
		},
		{
			Title: "用 Python 搭建你的第一个 AI Agent",
			Slug:  "python-ai-agent",
			Summary: "从工具调用到记忆模块，手把手实现一个可扩展的智能代理，理解 Agent 与普通聊天机器人的本质区别。",
			Cover: IMG + "minimal%20flat%20illustration%20of%20a%20friendly%20robot%20assistant%20with%20glowing%20neural%20network%2C%20soft%20violet%20background&image_size=landscape_4_3",
			CategoryID: catByName["AI 与大模型"], AuthorID: userByName["angela"],
			Tags: pickTags("Python", "AI", "LLM"),
			Status: "published", ReadingMinutes: 16, Views: 3210, Likes: 245,
			PublishedAt: mustParseDate("2026-03-30"),
			Content: toContent(
				p("很多人误以为调用一次大模型接口就叫 Agent。真正的 Agent 具备三个特征：能感知环境、能调用工具、能根据结果调整下一步行动。"),
				h2("Agent 的核心组成"),
				ul("规划（Planning）：把目标拆解成可执行的步骤", "工具（Tools）：把外部能力暴露给模型", "记忆（Memory）：保留上下文与历史经验"),
				h2("工具调用的实现"),
				p("把函数描述成模型能理解的结构，让模型决定何时调用："),
				code("python", `import json
from openai import OpenAI

client = OpenAI()

def get_weather(city: str) -> str:
    return f"{city} 今天晴，气温 22 度"

tools = [{
    "type": "function",
    "function": {
        "name": "get_weather",
        "description": "查询指定城市的天气",
        "parameters": {
            "type": "object",
            "properties": {"city": {"type": "string"}},
            "required": ["city"],
        },
    },
}]`),
				h2("加入记忆模块"),
				p("记忆让 Agent 从「一次性问答」升级为「持续协作」。最简单的做法是把对话历史做滚动摘要，再配合向量检索召回长期记忆。"),
				quote("Agent 的价值不在于更聪明的模型，而在于更完整的闭环。"),
			),
		},
		{
			Title: "Redis 分布式锁的正确使用方式",
			Slug:  "redis-lock",
			Summary: "分析分布式锁的实现原理、常见误区以及 Redisson 的工程实践，避开那些看似正确却暗藏风险的写法。",
			Cover: IMG + "minimal%20flat%20illustration%20of%20a%20glowing%20red%20key%20and%20padlock%20on%20a%20circuit%20board%2C%20clean%20background&image_size=landscape_4_3",
			CategoryID: catByName["Redis"], AuthorID: userByName["angela"],
			Tags: pickTags("Redis", "分布式"),
			Status: "published", ReadingMinutes: 11, Views: 978, Likes: 67,
			PublishedAt: mustParseDate("2026-03-08"),
			Content: toContent(
				p("分布式锁看起来简单，真正写好却不容易。从过期时间到释放校验，每一步都有坑。"),
				h2("最朴素的实现"),
				code("java", `// 加锁：保证原子性
Boolean ok = redis.opsForValue()
    .setIfAbsent("lock:order:1", "uuid", 30, TimeUnit.SECONDS);

// 释放：必须校验持有者，防止误删别人的锁
if ("uuid".equals(redis.opsForValue().get("lock:order:1"))) {
    redis.delete("lock:order:1");
}`),
				h2("常见误区"),
				ul("加锁与设置过期时间分成两条命令（非原子）", "释放锁时没有校验持有者，导致误删", "业务执行时间超过锁过期时间，出现超卖"),
				h2("Redisson 的看门狗"),
				p("Redisson 通过看门狗机制自动续期：加锁成功后启动后台线程，在锁过期前定期刷新，直到业务主动释放，从而避免业务未完成锁就过期的问题。"),
				quote("锁的本质是协调，而不是保证。"),
			),
		},
		{
			Title: "Java 并发编程：读懂 AQS 的核心设计",
			Slug:  "java-aqs",
			Summary: "从 state 状态到 CLH 等待队列，理解 ReentrantLock、Semaphore 背后共同依赖的抽象同步器。",
			Cover: IMG + "minimal%20flat%20illustration%20of%20parallel%20orange%20threads%20and%20a%20queue%20structure%2C%20clean%20modern%20background&image_size=landscape_4_3",
			CategoryID: catByName["Java"], AuthorID: userByName["angela"],
			Tags: pickTags("Java", "并发"),
			Status: "published", ReadingMinutes: 13, Views: 1420, Likes: 110,
			PublishedAt: mustParseDate("2026-02-19"),
			Content: toContent(
				p("AQS（AbstractQueuedSynchronizer）是 JUC 包的基石。理解了它，ReentrantLock、Semaphore、CountDownLatch 就都只是一层薄薄的封装。"),
				h2("AQS 的核心设计"),
				p("AQS 内部维护一个 volatile 的 state 变量和一个 FIFO 的双向等待队列。子类只需要定义 state 的含义，并实现 tryAcquire / tryRelease。"),
				h2("state 与 CLH 队列"),
				code("java", `// 独占模式下的获取逻辑（简化）
protected boolean tryAcquire(int arg) {
    Thread current = Thread.currentThread();
    int c = getState();
    if (c == 0) {
        if (compareAndSetState(0, arg)) {
            setExclusiveOwnerThread(current);
            return true;
        }
    } else if (current == getExclusiveOwnerThread()) {
        setState(c + arg); // 可重入
        return true;
    }
    return false;
}`),
				ul("state 用 CAS 修改，保证并发安全", "获取失败则包装成 Node 入队并挂起", "释放时唤醒后继节点，形成公平或非公平的竞争"),
			),
		},
		{
			Title: "算法：动态规划的入门与思维转换",
			Slug:  "dp-intro",
			Summary: "从递归到记忆化再到递推，用一道经典例题讲清楚动态规划到底在「规划」什么。",
			Cover: IMG + "minimal%20flat%20illustration%20of%20a%20staircase%20of%20glowing%20green%20dots%20forming%20an%20optimal%20path%2C%20clean%20background&image_size=landscape_4_3",
			CategoryID: catByName["算法与数据结构"], AuthorID: userByName["angela"],
			Tags: pickTags("算法", "DP"),
			Status: "published", ReadingMinutes: 10, Views: 860, Likes: 72,
			PublishedAt: mustParseDate("2026-01-25"),
			Content: toContent(
				p("动态规划难的不是代码，而是「状态定义」。一旦把状态想清楚，转移方程往往水到渠成。"),
				h2("从递归到记忆化"),
				p("以爬楼梯为例：每次可以走 1 或 2 阶，问走到第 n 阶有多少种走法。"),
				code("python", `from functools import lru_cache

@lru_cache(maxsize=None)
def climb(n: int) -> int:
    if n <= 2:
        return n
    return climb(n - 1) + climb(n - 2)`),
				h2("转为递推，压缩空间"),
				code("python", `def climb(n: int) -> int:
    if n <= 2:
        return n
    prev, cur = 1, 2
    for _ in range(3, n + 1):
        prev, cur = cur, prev + cur
    return cur`),
				quote("好的状态定义，能让复杂问题瞬间变得朴素。"),
			),
		},
		{
			Title: "大模型 RAG 检索增强实战",
			Slug:  "rag-practice",
			Summary: "把企业知识库接入大模型，从文档切分、向量检索到重排序，一步步搭建可用的问答系统。",
			Cover: IMG + "minimal%20flat%20illustration%20of%20documents%20and%20a%20magnifying%20glass%20connected%20to%20a%20glowing%20brain%2C%20blue%20background&image_size=landscape_4_3",
			CategoryID: catByName["AI 与大模型"], AuthorID: userByName["angela"],
			Tags: pickTags("RAG", "LLM", "向量检索"),
			Status: "published", ReadingMinutes: 15, Views: 2760, Likes: 203,
			PublishedAt: mustParseDate("2026-01-06"),
			Content: toContent(
				p("大模型的知识有截止日期，也无法访问你的私有数据。RAG（检索增强生成）通过「先检索、再生成」，让模型基于真实资料回答问题。"),
				h2("RAG 的标准流程"),
				ul("切分：把长文档切成语义完整的片段", "向量化：用 Embedding 模型把片段转成向量", "检索：根据问题召回最相关的 Top-K 片段", "生成：把片段作为上下文交给大模型作答"),
				h2("向量检索的代码骨架"),
				code("python", `from openai import OpenAI

client = OpenAI()

def embed(text: str) -> list[float]:
    return client.embeddings.create(
        model="text-embedding-3-small",
        input=text,
    ).data[0].embedding`),
				h2("效果优化"),
				ul("切分时保留标题层级，避免语义割裂", "加入重排序（Rerank）提升召回精度", "在提示词中强制模型「先引用、再回答」，减少幻觉"),
			),
		},
		{
			Title: "Vue3 Composition API 深度解析：从 useXxx 到源码",
			Slug:  "vue3-composition",
			Summary: "Luna 带你从使用者角度一步步挖到 Vue3 响应式系统的底层，理解 ref、reactive、computed 到底在做什么。",
			Cover: IMG + "cute%20pastel%20illustration%20of%20a%20Vue.js%20mascot%20fox%20with%20glowing%20green%20eyes%2C%20soft%20pink%20background&image_size=landscape_4_3",
			CategoryID: catByName["前端开发"], AuthorID: userByName["luna"],
			Tags: pickTags("Vue", "前端", "响应式"),
			Status: "published", ReadingMinutes: 11, Views: 1340, Likes: 156,
			PublishedAt: mustParseDate("2026-05-22"),
			Content: toContent(
				p("大家好我是 Luna 月野兔～最近在重构一个老项目，趁此机会把 Vue3 的 Composition API 重新梳理了一遍，分享给大家！"),
				h2("为什么要从 Options 切到 Composition"),
				p("当组件逻辑变复杂后，Options API 的 data/methods/computed 会让同一个功能的代码散落在四处，难以维护。Composition 的核心是「按功能组织代码」。"),
				h2("ref vs reactive"),
				code("js", `import { ref, reactive } from 'vue'

// ref 可以包装任意值，底层会自动判断是否需要深度代理
const count = ref(0)
const user = ref({ name: 'Luna' })

// reactive 只接受对象/数组，本身就是响应式代理
const state = reactive({ count: 0, user: { name: 'Luna' } })`),
				h2("自己写一个 useCounter"),
				code("js", `export function useCounter(initial = 0) {
  const count = ref(initial)
  const inc = () => count.value++
  const dec = () => count.value--
  const reset = () => count.value = initial
  return { count, inc, dec, reset }
}`),
				quote("Composition API 最棒的地方是逻辑复用比 Mixins 干净太多了！"),
			),
		},
		{
			Title: "微服务治理实战：熔断、限流与链路追踪",
			Slug:  "microservice-governance",
			Summary: "当服务数量从 3 个涨到 30 个，你需要一套完整的治理体系来防止雪崩。这篇文章从架构师视角分享落地经验。",
			Cover: IMG + "minimal%20illustration%20of%20interconnected%20service%20mesh%20nodes%20with%20circuit%20breaker%20icons%2C%20dark%20teal%20background&image_size=landscape_4_3",
			CategoryID: catByName["Go 语言"], AuthorID: userByName["chenmo"],
			Tags: pickTags("微服务", "Go", "架构"),
			Status: "published", ReadingMinutes: 18, Views: 2100, Likes: 198,
			PublishedAt: mustParseDate("2026-05-10"),
			Content: toContent(
				p("服务治理不是锦上添花，而是微服务架构的安全阀。没有治理的微服务，本质上只是把单体的复杂度分散到了网络上。"),
				h2("熔断：防止雪崩的第一道防线"),
				p("熔断器有三种状态：Closed（正常）、Open（熔断）、Half-Open（尝试恢复）。连续失败 N 次后打开，一段时间后放少量请求探测。"),
				code("go", `import "github.com/sony/gobreaker"

var cb = gobreaker.NewCircuitBreaker(gobreaker.Settings{
    Name:        'redis-cache',
    MaxRequests: 3,
    Interval:    10 * time.Second,
    Timeout:     30 * time.Second,
})

// 调用受保护的资源
result, err := cb.Execute(func() (interface{}, error) {
    return redis.Get(ctx, key).Result()
})`),
				h2("限流：保护自己不被打垮"),
				ul("令牌桶：允许突发流量，匀速补充令牌", "漏桶：严格匀速，削峰填谷", "滑动窗口：比固定窗口更平滑"),
				h2("链路追踪"),
				p("把 trace_id 从入口一路透传到最底层，出问题时才能还原整个调用链。Go 里推荐用 OpenTelemetry + Jaeger。"),
			),
		},
		{
			Title: "Transformer 的位置编码到底在编码什么",
			Slug:  "transformer-positional",
			Summary: "从 Sinusoidal 到 Rotary，从小白兔视角把位置编码这个看似简单实则精妙的设计讲透。",
			Cover: IMG + "cute%20pastel%20illustration%20of%20a%20neural%20network%20rabbit%20with%20glowing%20attention%20heads%2C%20soft%20lavender%20background&image_size=landscape_4_3",
			CategoryID: catByName["AI 与大模型"], AuthorID: userByName["xiaoyu"],
			Tags: pickTags("Transformer", "AI", "LLM"),
			Status: "published", ReadingMinutes: 12, Views: 1860, Likes: 210,
			PublishedAt: mustParseDate("2026-04-18"),
			Content: toContent(
				p("大家好我是小鱼同学！在读博期间天天和 Transformer 打交道，发现很多同学对位置编码一知半解，今天花时间整理一下。"),
				h2("为什么需要位置编码"),
				p("Attention 本身是 permutation equivariant 的——打乱输入顺序，输出也会跟着打乱，但内容完全一样。模型无法知道「第 3 个 token 在第 5 个前面」。"),
				h2("Sinusoidal 编码"),
				code("python", `import numpy as np

def sinusoidal_pe(pos, d_model):
    pe = np.zeros((pos, d_model))
    position = np.arange(pos)[:, np.newaxis]
    div_term = np.exp(
        np.arange(0, d_model, 2) * -(np.log(10000.0) / d_model)
    )
    pe[:, 0::2] = np.sin(position * div_term)
    pe[:, 1::2] = np.cos(position * div_term)
    return pe`),
				h2("RoPE 的精妙之处"),
				p("旋转位置编码（Rotary Position Embedding）把位置信息直接注入到 Q 和 K 里，让内积天然带有相对位置感知。这也是 Llama、Mistral 系列模型选择 RoPE 的原因。"),
				quote("好的位置编码，应该让模型轻松学到「距离」，而不是死记硬背「坐标」。"),
			),
		},
		{
			Title: "用 Docker Compose 搭建你的全栈开发环境",
			Slug:  "docker-compose-dev",
			Summary: "一份可以直接复用的 docker-compose.yml，包含 React + Node + MySQL + Redis + Nginx，开箱即用。",
			Cover: IMG + "minimal%20flat%20illustration%20of%20stacked%20colorful%20docker%20containers%20connected%20with%20network%20lines%2C%20clean%20background&image_size=landscape_4_3",
			CategoryID: catByName["后端开发"], AuthorID: userByName["mike"],
			Tags: pickTags("Docker", "DevOps", "全栈"),
			Status: "published", ReadingMinutes: 10, Views: 1120, Likes: 89,
			PublishedAt: mustParseDate("2026-03-25"),
			Content: toContent(
				p("每次换电脑重新配环境都是一场灾难？我把自己日常开发用的 compose 文件整理出来，开箱即用，希望能帮到你。"),
				h2("目录结构"),
				code("yaml", `services:
  frontend:
    build: ./frontend
    ports: ["3000:3000"]
    depends_on: [backend]

  backend:
    build: ./backend
    ports: ["8080:8080"]
    environment:
      - DB_HOST=mysql
      - REDIS_HOST=redis
    depends_on: [mysql, redis]

  mysql:
    image: mysql:8.0
    volumes: ["mysql-data:/var/lib/mysql"]
    environment:
      MYSQL_ROOT_PASSWORD: root
      MYSQL_DATABASE: app

  redis:
    image: redis:7-alpine

volumes:
  mysql-data:`),
				h2("开发环境的坑"),
				ul("不要把 node_modules 挂进容器里，版本会冲突", "热重载需要把宿主机目录挂进去", "数据库数据卷一定要命名，避免重建时丢失"),
				h2("一键启动"),
				code("bash", `docker compose up -d --build
docker compose logs -f backend`),
			),
		},
		{
			Title: "CSS Grid 不完全指南：10 个你必须知道的技巧",
			Slug:  "css-grid-layout",
			Summary: "从 grid-template-areas 到 subgrid，Luna 带你一次性搞懂 CSS Grid 的核心概念和实用写法。",
			Cover: IMG + "cute%20pastel%20illustration%20of%20a%20grid%20layout%20with%20colorful%20cells%20floating%2C%20soft%20pink%20background&image_size=landscape_4_3",
			CategoryID: catByName["前端开发"], AuthorID: userByName["luna"],
			Tags: pickTags("CSS", "前端", "布局"),
			Status: "published", ReadingMinutes: 8, Views: 980, Likes: 134,
			PublishedAt: mustParseDate("2026-02-14"),
			Content: toContent(
				p("Hi hi～又见面啦！今天来聊聊 CSS Grid，这个我日常写页面离不开的神器。"),
				h2("Grid vs Flexbox"),
				p("一句话区分：Flex 是一维的（行或列），Grid 是二维的（行和列同时控制）。做整体页面布局选 Grid，局部对齐选 Flex。"),
				code("css", `.layout {
  display: grid;
  grid-template-columns: 240px 1fr 300px;
  grid-template-rows: auto 1fr auto;
  grid-template-areas:
    "header header header"
    "sidebar main ads"
    "footer footer footer";
  min-height: 100vh;
}

.header  { grid-area: header; }
.sidebar { grid-area: sidebar; }
.main    { grid-area: main; }
.ads     { grid-area: ads; }
.footer  { grid-area: footer; }`),
				h2("auto-fit vs auto-fill"),
				p("两者都会自动创建列，但 auto-fit 在容器比内容宽时会拉伸子元素填满，auto-fill 则会保留空的轨道。做响应式卡片墙时 auto-fit 更常用。"),
				quote("学会 Grid 之后，我写布局再也没碰过 float。"),
			),
		},
	}

	// Create 时，因为 Article.Tags 是关联切片，GORM 会自动插入 article_tags 中间表记录
	return db.Create(&articles).Error
}
