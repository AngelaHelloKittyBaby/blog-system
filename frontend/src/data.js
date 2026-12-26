// 站点数据层：导航、一言、作者信息、站点统计、音乐、分类/标签/归档、文章（含封面与正文）
// 正文以结构化内容块存储，详情页按块类型渲染，避免引入 Markdown 解析依赖。

const IMG = 'https://coresg-normal.trae.ai/api/ide/v1/text_to_image?prompt='
const enc = (p) => encodeURIComponent(p)

export const heroCover = `${IMG}${enc(
  'dreamy pink fairyland landscape, blossom cherry trees, soft pastel pink and lavender gradient sky, floating petals and glowing light, ethereal romantic fantasy banner, highly detailed'
)}&image_size=landscape_16_9`

// 导航项：[名称, 路由 key, 图标 emoji]
// 说明：「文章」列表与「归档」高度重复，归档更丰富（带封面/作者/排序），故去掉「文章」只留「归档」；
//       「留言板」不再是独立页面，改成「给某人留言」嵌在关于页 / 作者页的资料区，所以导航里也去掉。
export const nav = [
  ['首页', 'home', '🏠'],
  ['创作', 'write', '✍️'],
  ['归档', 'archive', '📦'],
  ['关于', 'about', '🎀']
]

// 顶部 Banner 轮播的「一言」
export const sentences = [
  '愿你走出半生，归来仍是少年。',
  '代码写尽千行，不及人间一缕烟火。',
  '把每一次踩坑，都写成一页温柔的注脚。',
  '所有的努力，都在暗中标好了价格。',
  '愿你所行皆坦途，所念皆如愿。'
]

export const profile = {
  name: 'AngelaHelloKittyBaby',
  avatar: '/avatar.jpg?v=2',
  role: '全栈开发者 · 技术写作者',
  bio: '相信代码可以改变世界。这里记录我在工程实践中的思考、踩坑与沉淀，愿每一篇文字都能帮你少走一段弯路。',
  email: 'angela@hello-kitty.dev',
  techStack: ['Go', 'React', 'Java', 'MySQL', 'Redis', 'Python'],
  focus: ['分布式架构', '性能优化', 'AI 应用'],
  following: 128,
  followers: 3628,
  location: '中国 · 杭州',
  stats: { articles: 48, views: 128560, likes: 2400 },
  socials: [
    ['GitHub', '⌘'],
    ['知乎', '知'],
    ['微信', '☺'],
    ['邮箱', '✉']
  ]
}

export const currentUser = {
  name: '访客小可爱',
  avatar:
    'data:image/svg+xml,' +
    encodeURIComponent(
      `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 80 80'>
        <defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'>
          <stop offset='0%' stop-color='#ffc8d9'/>
          <stop offset='100%' stop-color='#ff8fbc'/>
        </linearGradient></defs>
        <rect width='80' height='80' rx='40' fill='url(#g)'/>
        <circle cx='40' cy='32' r='14' fill='#fff5f8' opacity='0.95'/>
        <ellipse cx='40' cy='70' rx='24' ry='18' fill='#fff5f8' opacity='0.95'/>
        <circle cx='35' cy='30' r='2.2' fill='#5c3a4a'/>
        <circle cx='45' cy='30' r='2.2' fill='#5c3a4a'/>
        <circle cx='32' cy='35' r='2.5' fill='#ff8fbc' opacity='0.6'/>
        <circle cx='48' cy='35' r='2.5' fill='#ff8fbc' opacity='0.6'/>
        <path d='M36 38 Q40 41 44 38' stroke='#5c3a4a' stroke-width='1.8' fill='none' stroke-linecap='round'/>
      </svg>`
    )
}

// 访客留言（悬浮音乐 CD 时钟展开显示）
export const messages = [
  ['小丸子', '博客好粉嫩，一眼就收藏啦～'],
  ['路人甲', '这个音乐播放器也太可爱了吧！'],
  ['代码搬运工', '跟着你的文章少走了好多弯路，谢谢！'],
  ['夜猫咪', '半夜刷到，粉色暴击，爱了爱了'],
  ['测试酱', '音符飘来飘去的好治愈 🎵'],
  ['热心网友', '求更新，等你的下一篇～']
]

export const siteStats = [
  ['访问量', 128560],
  ['文章数', 48],
  ['标签数', 36],
  ['运行天数', 1832]
]

// 悬浮音乐播放器播放列表（UI 展示，可替换为真实音频地址）
export const playlist = [
  { title: '晴天', artist: '周杰伦', cover: heroCover },
  { title: '代码与咖啡', artist: '午后时光', cover: '' },
  { title: '山间的风', artist: '远方', cover: '' }
]

export const categories = [
  ['全部文章', 'all'],
  ['Go 语言', 'go'],
  ['Java', 'java'],
  ['Python', 'python'],
  ['MySQL', 'mysql'],
  ['Redis', 'redis'],
  ['前端开发', 'frontend'],
  ['算法与数据结构', 'algorithm'],
  ['AI 与大模型', 'ai'],
  ['后端开发', 'docker']
]

export const tagCloud = [
  ['Go', 12],
  ['MySQL', 6],
  ['Redis', 4],
  ['React', 5],
  ['Java', 8],
  ['Python', 9],
  ['AI', 7],
  ['架构', 6],
  ['并发', 4],
  ['性能优化', 5],
  ['算法', 3],
  ['分布式', 4]
]

export const archives = [
  ['2026 年 5 月', 4],
  ['2026 年 4 月', 6],
  ['2026 年 3 月', 5],
  ['2026 年 2 月', 3],
  ['2026 年 1 月', 7]
]

export const communityAuthors = [
  {
    id: 'angela',
    name: 'AngelaHelloKittyBaby',
    avatar: '/avatar.jpg?v=2',
    role: '全栈开发者 · 技术写作者',
    bio: '相信代码可以改变世界。这里记录我在工程实践中的思考、踩坑与沉淀，愿每一篇文字都能帮你少走一段弯路。',
    following: 128,
    followers: 3628
  },
  {
    id: 'luna',
    name: 'Luna月野兔',
    role: '前端工程师 · 二次元爱好者',
    bio: '热爱一切粉粉嫩嫩的前端技术，Vue 与 CSS 爱好者，平时写写组件库，也写写小demo。',
    following: 86,
    followers: 2140,
    avatar:
      'data:image/svg+xml,' +
      encodeURIComponent(
        `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 80 80'>
          <defs><linearGradient id='g2' x1='0' y1='0' x2='1' y2='1'>
            <stop offset='0%' stop-color='#ffd6e4'/>
            <stop offset='100%' stop-color='#ff6fa8'/>
          </linearGradient></defs>
          <rect width='80' height='80' rx='40' fill='url(#g2)'/>
          <circle cx='40' cy='32' r='14' fill='#fff5f8' opacity='0.95'/>
          <ellipse cx='40' cy='70' rx='24' ry='18' fill='#fff5f8' opacity='0.95'/>
          <path d='M30 22 L40 14 L50 22' stroke='#fff' stroke-width='3' fill='none' stroke-linecap='round'/>
          <circle cx='35' cy='30' r='2.2' fill='#5c3a4a'/>
          <circle cx='45' cy='30' r='2.2' fill='#5c3a4a'/>
        </svg>`
      )
  },
  {
    id: 'chenmo',
    name: '沉默的代码',
    role: '后端架构师 · 开源贡献者',
    bio: '十年后端老兵，专注高并发架构与微服务治理，喜欢把复杂的系统讲简单。',
    following: 52,
    followers: 1876,
    avatar:
      'data:image/svg+xml,' +
      encodeURIComponent(
        `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 80 80'>
          <defs><linearGradient id='g3' x1='0' y1='0' x2='1' y2='1'>
            <stop offset='0%' stop-color='#ffb8d0'/>
            <stop offset='100%' stop-color='#e85a8f'/>
          </linearGradient></defs>
          <rect width='80' height='80' rx='40' fill='url(#g3)'/>
          <circle cx='40' cy='32' r='14' fill='#fff5f8' opacity='0.95'/>
          <ellipse cx='40' cy='70' rx='24' ry='18' fill='#fff5f8' opacity='0.95'/>
          <circle cx='35' cy='30' r='2.2' fill='#5c3a4a'/>
          <circle cx='45' cy='30' r='2.2' fill='#5c3a4a'/>
          <path d='M33 38 Q40 42 47 38' stroke='#5c3a4a' stroke-width='1.8' fill='none' stroke-linecap='round'/>
        </svg>`
      )
  },
  {
    id: 'xiaoyu',
    name: '小鱼同学',
    role: 'AI 算法工程师 · 在读博士',
    bio: '在读博士，天天和 Transformer 打交道，喜欢用最通俗的话讲清楚最复杂的模型。',
    following: 203,
    followers: 5210,
    avatar:
      'data:image/svg+xml,' +
      encodeURIComponent(
        `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 80 80'>
          <defs><linearGradient id='g4' x1='0' y1='0' x2='1' y2='1'>
            <stop offset='0%' stop-color='#ffe0eb'/>
            <stop offset='100%' stop-color='#ff9cc0'/>
          </linearGradient></defs>
          <rect width='80' height='80' rx='40' fill='url(#g4)'/>
          <circle cx='40' cy='32' r='14' fill='#fff5f8' opacity='0.95'/>
          <ellipse cx='40' cy='70' rx='24' ry='18' fill='#fff5f8' opacity='0.95'/>
          <circle cx='35' cy='30' r='2.2' fill='#5c3a4a'/>
          <circle cx='45' cy='30' r='2.2' fill='#5c3a4a'/>
          <circle cx='40' cy='37' r='1.8' fill='#e85a8f'/>
        </svg>`
      )
  },
  {
    id: 'mike',
    name: '麦克的技术笔记',
    role: '全栈开发者 · 独立博主',
    bio: '独立开发者，喜欢折腾各种技术栈与工具链，热衷于把踩过的坑整理成笔记。',
    following: 74,
    followers: 1290,
    avatar:
      'data:image/svg+xml,' +
      encodeURIComponent(
        `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 80 80'>
          <defs><linearGradient id='g5' x1='0' y1='0' x2='1' y2='1'>
            <stop offset='0%' stop-color='#ffc8d9'/>
            <stop offset='100%' stop-color='#ff7dae'/>
          </linearGradient></defs>
          <rect width='80' height='80' rx='40' fill='url(#g5)'/>
          <circle cx='40' cy='32' r='14' fill='#fff5f8' opacity='0.95'/>
          <ellipse cx='40' cy='70' rx='24' ry='18' fill='#fff5f8' opacity='0.95'/>
          <rect x='32' y='26' width='16' height='3' rx='1.5' fill='#5c3a4a'/>
          <circle cx='35' cy='32' r='2' fill='#5c3a4a'/>
          <circle cx='45' cy='32' r='2' fill='#5c3a4a'/>
        </svg>`
      )
  }
]

export const articles = [
  {
    id: 'go-web-service',
    author: 'angela',
    title: '从零构建一个高性能 Go Web 服务',
    summary: '深入理解 Go HTTP 服务的架构设计、并发模型与性能优化，带你构建真正能扛住流量的生产级 Web 服务。',
    category: 'Go 语言',
    slug: 'go',
    date: '2026-05-18',
    reading: 14,
    views: 2480,
    likes: 186,
    tags: ['Go', '后端', '架构'],
    pinned: true,
    cover: `${IMG}${enc(
      'minimal flat illustration of interconnected blue server nodes and glowing network lines, clean modern technology background'
    )}&image_size=landscape_4_3`,
    content: [
      { t: 'p', v: 'Go 语言凭借极简的语法、原生的并发支持和出色的运行时性能，已经成为构建高并发后端服务的主流选择。这篇文章会从最朴素的一个 HTTP 服务出发，逐步拆解它在生产环境中需要面对的问题。' },
      { t: 'h2', v: '为什么是 Go' },
      { t: 'p', v: '相比传统语言，Go 的优势在于「简单」和「可预测」。没有复杂的继承体系，没有漫长的编译时间，goroutine 让并发编程的入门门槛大幅降低，而 GC 的持续优化也让延迟变得可控。' },
      { t: 'h2', v: '一个最小可用的 HTTP 服务' },
      { t: 'p', v: '标准库 net/http 已经足够强大，很多时候你并不需要引入任何框架。下面是一个具备优雅关闭能力的服务骨架：' },
      { t: 'code', lang: 'go', v: 'func main() {\n\tmux := http.NewServeMux()\n\tmux.HandleFunc("/healthz", func(w http.ResponseWriter, r *http.Request) {\n\t\tw.WriteHeader(http.StatusOK)\n\t\t_, _ = w.Write([]byte("ok"))\n\t})\n\n\tsrv := &http.Server{\n\t\tAddr:         ":8080",\n\t\tHandler:      mux,\n\t\tReadTimeout:  5 * time.Second,\n\t\tWriteTimeout: 10 * time.Second,\n\t}\n\n\tgo func() {\n\t\tif err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {\n\t\t\tlog.Fatalf("listen: %v", err)\n\t\t}\n\t}()\n\n\tquit := make(chan os.Signal, 1)\n\tsignal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)\n\t<-quit\n\n\tctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)\n\tdefer cancel()\n\t_ = srv.Shutdown(ctx)\n}' },
      { t: 'h2', v: '并发模型：Goroutine 与 Channel' },
      { t: 'p', v: 'Go 的并发哲学是「不要通过共享内存来通信，而要通过通信来共享内存」。理解这句话，才能写出没有数据竞争的代码。' },
      { t: 'ul', items: ['用 channel 传递数据所有权，而不是到处加锁', '为每个请求设置超时，避免 goroutine 泄漏', '用 context 贯穿调用链，实现级联取消'] },
      { t: 'quote', v: '并发不是并行。并发是一种结构，并行是一种执行方式。' },
      { t: 'h2', v: '性能优化清单' },
      { t: 'ul', items: ['复用对象，减少 GC 压力（sync.Pool）', '合理设置连接池与超时时间', '用 pprof 定位真实瓶颈，而不是凭感觉优化'] }
    ]
  },
  {
    id: 'mysql-index',
    author: 'angela',
    title: 'MySQL 索引优化：从原理到实践',
    summary: '一篇文章掌握 B+Tree 索引、执行计划与慢查询优化，解决真实业务中那些「明明建了索引却依然很慢」的问题。',
    category: 'MySQL',
    slug: 'mysql',
    date: '2026-04-27',
    reading: 12,
    views: 1892,
    likes: 124,
    tags: ['MySQL', '性能优化'],
    pinned: true,
    cover: `${IMG}${enc(
      'minimal flat illustration of a glowing teal database cylinder with tree index structure, clean modern background'
    )}&image_size=landscape_4_3`,
    content: [
      { t: 'p', v: '很多同学遇到过这样的情况：明明给字段建了索引，查询却依然走全表扫描。要弄清楚原因，必须回到索引的底层数据结构。' },
      { t: 'h2', v: 'B+Tree 的结构' },
      { t: 'p', v: 'InnoDB 使用 B+Tree 作为索引结构。所有数据都存储在叶子节点，叶子节点之间用双向链表相连，这使得范围查询非常高效。' },
      { t: 'code', lang: 'sql', v: '-- 在 name 上建立二级索引\nALTER TABLE users ADD INDEX idx_name (name);\n\n-- 命中索引\nSELECT id, name FROM users WHERE name = \'Angela\';\n\n-- 索引失效：对索引列做函数运算\nSELECT * FROM users WHERE DATE(created_at) = \'2026-04-27\';' },
      { t: 'h2', v: '用执行计划看清真相' },
      { t: 'p', v: 'EXPLAIN 是我们排查慢查询的第一工具，重点关注 type、key 和 rows 三列。' },
      { t: 'code', lang: 'sql', v: 'EXPLAIN SELECT * FROM orders\nWHERE user_id = 10086 AND status = 1\nORDER BY created_at DESC\nLIMIT 20;' },
      { t: 'h2', v: '最常见的失效场景' },
      { t: 'ul', items: ['索引列参与计算或函数运算', '隐式类型转换（字符串列传了数字）', '前导模糊查询 LIKE \'%xx\'', '复合索引未遵守最左前缀原则'] },
      { t: 'quote', v: '优化的第一步永远是测量，而不是猜测。' },
      { t: 'h2', v: '优化建议' },
      { t: 'ul', items: ['优先使用覆盖索引，减少回表', '把区分度高的列放在复合索引左侧', '用慢查询日志 + pt-query-digest 定期体检'] }
    ]
  },
  {
    id: 'react-state',
    author: 'angela',
    title: 'React 状态管理的最佳实践',
    summary: '对比 Context、Zustand 与 Redux，结合真实场景聊聊不同规模的项目应该如何选择状态管理方案。',
    category: '前端开发',
    slug: 'frontend',
    date: '2026-04-12',
    reading: 9,
    views: 1560,
    likes: 98,
    tags: ['React', '前端'],
    cover: `${IMG}${enc(
      'minimal flat illustration of interconnected pastel purple ui component blocks, clean modern background'
    )}&image_size=landscape_4_3`,
    content: [
      { t: 'p', v: '状态管理是 React 项目里最容易「用力过猛」的地方。很多团队在项目初期就引入了重型方案，结果只是管理了一个弹窗开关的可见性。' },
      { t: 'h2', v: '三种方案对比' },
      { t: 'ul', items: ['Context：适合低频更新的全局数据（主题、用户信息）', 'Zustand：极简 API，适合绝大多数中小型应用', 'Redux：生态成熟，适合大型团队与复杂交互'] },
      { t: 'h2', v: '当 Context 就够了' },
      { t: 'p', v: '如果只是想在组件树里共享主题或语言，Context 完全够用，无需引入任何库：' },
      { t: 'code', lang: 'jsx', v: "const ThemeContext = createContext('dark')\n\nfunction App() {\n  return (\n    <ThemeContext.Provider value=\"dark\">\n      <Layout />\n    </ThemeContext.Provider>\n  )\n}" },
      { t: 'h2', v: 'Zustand 的极简哲学' },
      { t: 'code', lang: 'js', v: "import { create } from 'zustand'\n\nconst useStore = create((set) => ({\n  count: 0,\n  inc: () => set((s) => ({ count: s.count + 1 }))\n}))" },
      { t: 'p', v: '选型的核心不是「哪个最先进」，而是「哪个最匹配当前团队的复杂度」。方案越重，抽象成本越高。' }
    ]
  },
  {
    id: 'python-ai-agent',
    author: 'angela',
    title: '用 Python 搭建你的第一个 AI Agent',
    summary: '从工具调用到记忆模块，手把手实现一个可扩展的智能代理，理解 Agent 与普通聊天机器人的本质区别。',
    category: 'AI 与大模型',
    slug: 'ai',
    date: '2026-03-30',
    reading: 16,
    views: 3210,
    likes: 245,
    tags: ['Python', 'AI', 'LLM'],
    cover: `${IMG}${enc(
      'minimal flat illustration of a friendly robot assistant with glowing neural network, soft violet background'
    )}&image_size=landscape_4_3`,
    content: [
      { t: 'p', v: '很多人误以为调用一次大模型接口就叫 Agent。真正的 Agent 具备三个特征：能感知环境、能调用工具、能根据结果调整下一步行动。' },
      { t: 'h2', v: 'Agent 的核心组成' },
      { t: 'ul', items: ['规划（Planning）：把目标拆解成可执行的步骤', '工具（Tools）：把外部能力暴露给模型', '记忆（Memory）：保留上下文与历史经验'] },
      { t: 'h2', v: '工具调用的实现' },
      { t: 'p', v: '把函数描述成模型能理解的结构，让模型决定何时调用：' },
      { t: 'code', lang: 'python', v: 'import json\nfrom openai import OpenAI\n\nclient = OpenAI()\n\ndef get_weather(city: str) -> str:\n    return f"{city} 今天晴，气温 22 度"\n\ntools = [{\n    "type": "function",\n    "function": {\n        "name": "get_weather",\n        "description": "查询指定城市的天气",\n        "parameters": {\n            "type": "object",\n            "properties": {"city": {"type": "string"}},\n            "required": ["city"],\n        },\n    },\n}]' },
      { t: 'h2', v: '加入记忆模块' },
      { t: 'p', v: '记忆让 Agent 从「一次性问答」升级为「持续协作」。最简单的做法是把对话历史做滚动摘要，再配合向量检索召回长期记忆。' },
      { t: 'quote', v: 'Agent 的价值不在于更聪明的模型，而在于更完整的闭环。' }
    ]
  },
  {
    id: 'redis-lock',
    author: 'angela',
    title: 'Redis 分布式锁的正确使用方式',
    summary: '分析分布式锁的实现原理、常见误区以及 Redisson 的工程实践，避开那些看似正确却暗藏风险的写法。',
    category: 'Redis',
    slug: 'redis',
    date: '2026-03-08',
    reading: 11,
    views: 978,
    likes: 67,
    tags: ['Redis', '分布式'],
    cover: `${IMG}${enc(
      'minimal flat illustration of a glowing red key and padlock on a circuit board, clean background'
    )}&image_size=landscape_4_3`,
    content: [
      { t: 'p', v: '分布式锁看起来简单，真正写好却不容易。从过期时间到释放校验，每一步都有坑。' },
      { t: 'h2', v: '最朴素的实现' },
      { t: 'code', lang: 'java', v: '// 加锁：保证原子性\nBoolean ok = redis.opsForValue()\n    .setIfAbsent("lock:order:1", "uuid", 30, TimeUnit.SECONDS);\n\n// 释放：必须校验持有者，防止误删别人的锁\nif ("uuid".equals(redis.opsForValue().get("lock:order:1"))) {\n    redis.delete("lock:order:1");\n}' },
      { t: 'h2', v: '常见误区' },
      { t: 'ul', items: ['加锁与设置过期时间分成两条命令（非原子）', '释放锁时没有校验持有者，导致误删', '业务执行时间超过锁过期时间，出现超卖'] },
      { t: 'h2', v: 'Redisson 的看门狗' },
      { t: 'p', v: 'Redisson 通过看门狗机制自动续期：加锁成功后启动后台线程，在锁过期前定期刷新，直到业务主动释放，从而避免业务未完成锁就过期的问题。' },
      { t: 'quote', v: '锁的本质是协调，而不是保证。' }
    ]
  },
  {
    id: 'java-aqs',
    author: 'angela',
    title: 'Java 并发编程：读懂 AQS 的核心设计',
    summary: '从 state 状态到 CLH 等待队列，理解 ReentrantLock、Semaphore 背后共同依赖的抽象同步器。',
    category: 'Java',
    slug: 'java',
    date: '2026-02-19',
    reading: 13,
    views: 1420,
    likes: 110,
    tags: ['Java', '并发'],
    cover: `${IMG}${enc(
      'minimal flat illustration of parallel orange threads and a queue structure, clean modern background'
    )}&image_size=landscape_4_3`,
    content: [
      { t: 'p', v: 'AQS（AbstractQueuedSynchronizer）是 JUC 包的基石。理解了它，ReentrantLock、Semaphore、CountDownLatch 就都只是一层薄薄的封装。' },
      { t: 'h2', v: 'AQS 的核心设计' },
      { t: 'p', v: 'AQS 内部维护一个 volatile 的 state 变量和一个 FIFO 的双向等待队列。子类只需要定义 state 的含义，并实现 tryAcquire / tryRelease。' },
      { t: 'h2', v: 'state 与 CLH 队列' },
      { t: 'code', lang: 'java', v: '// 独占模式下的获取逻辑（简化）\nprotected boolean tryAcquire(int arg) {\n    Thread current = Thread.currentThread();\n    int c = getState();\n    if (c == 0) {\n        if (compareAndSetState(0, arg)) {\n            setExclusiveOwnerThread(current);\n            return true;\n        }\n    } else if (current == getExclusiveOwnerThread()) {\n        setState(c + arg); // 可重入\n        return true;\n    }\n    return false;\n}' },
      { t: 'ul', items: ['state 用 CAS 修改，保证并发安全', '获取失败则包装成 Node 入队并挂起', '释放时唤醒后继节点，形成公平或非公平的竞争'] }
    ]
  },
  {
    id: 'dp-intro',
    author: 'angela',
    title: '算法：动态规划的入门与思维转换',
    summary: '从递归到记忆化再到递推，用一道经典例题讲清楚动态规划到底在「规划」什么。',
    category: '算法与数据结构',
    slug: 'algorithm',
    date: '2026-01-25',
    reading: 10,
    views: 860,
    likes: 72,
    tags: ['算法', 'DP'],
    cover: `${IMG}${enc(
      'minimal flat illustration of a staircase of glowing green dots forming an optimal path, clean background'
    )}&image_size=landscape_4_3`,
    content: [
      { t: 'p', v: '动态规划难的不是代码，而是「状态定义」。一旦把状态想清楚，转移方程往往水到渠成。' },
      { t: 'h2', v: '从递归到记忆化' },
      { t: 'p', v: '以爬楼梯为例：每次可以走 1 或 2 阶，问走到第 n 阶有多少种走法。' },
      { t: 'code', lang: 'python', v: 'from functools import lru_cache\n\n@lru_cache(maxsize=None)\ndef climb(n: int) -> int:\n    if n <= 2:\n        return n\n    return climb(n - 1) + climb(n - 2)' },
      { t: 'h2', v: '转为递推，压缩空间' },
      { t: 'code', lang: 'python', v: 'def climb(n: int) -> int:\n    if n <= 2:\n        return n\n    prev, cur = 1, 2\n    for _ in range(3, n + 1):\n        prev, cur = cur, prev + cur\n    return cur' },
      { t: 'quote', v: '好的状态定义，能让复杂问题瞬间变得朴素。' }
    ]
  },
  {
    id: 'rag-practice',
    author: 'angela',
    title: '大模型 RAG 检索增强实战',
    summary: '把企业知识库接入大模型，从文档切分、向量检索到重排序，一步步搭建可用的问答系统。',
    category: 'AI 与大模型',
    slug: 'ai',
    date: '2026-01-06',
    reading: 15,
    views: 2760,
    likes: 203,
    tags: ['RAG', 'LLM', '向量检索'],
    cover: `${IMG}${enc(
      'minimal flat illustration of documents and a magnifying glass connected to a glowing brain, blue background'
    )}&image_size=landscape_4_3`,
    content: [
      { t: 'p', v: '大模型的知识有截止日期，也无法访问你的私有数据。RAG（检索增强生成）通过「先检索、再生成」，让模型基于真实资料回答问题。' },
      { t: 'h2', v: 'RAG 的标准流程' },
      { t: 'ul', items: ['切分：把长文档切成语义完整的片段', '向量化：用 Embedding 模型把片段转成向量', '检索：根据问题召回最相关的 Top-K 片段', '生成：把片段作为上下文交给大模型作答'] },
      { t: 'h2', v: '向量检索的代码骨架' },
      { t: 'code', lang: 'python', v: 'from openai import OpenAI\n\nclient = OpenAI()\n\ndef embed(text: str) -> list[float]:\n    return client.embeddings.create(\n        model="text-embedding-3-small",\n        input=text,\n    ).data[0].embedding' },
      { t: 'h2', v: '效果优化' },
      { t: 'ul', items: ['切分时保留标题层级，避免语义割裂', '加入重排序（Rerank）提升召回精度', '在提示词中强制模型「先引用、再回答」，减少幻觉'] }
    ]
  },
  {
    id: 'vue3-composition',
    author: 'luna',
    title: 'Vue3 Composition API 深度解析：从 useXxx 到源码',
    summary: 'Luna 带你从使用者角度一步步挖到 Vue3 响应式系统的底层，理解 ref、reactive、computed 到底在做什么。',
    category: '前端开发',
    slug: 'frontend',
    date: '2026-05-22',
    reading: 11,
    views: 1340,
    likes: 156,
    tags: ['Vue', '前端', '响应式'],
    cover: `${IMG}${enc(
      'cute pastel illustration of a Vue.js mascot fox with glowing green eyes, soft pink background'
    )}&image_size=landscape_4_3`,
    content: [
      { t: 'p', v: '大家好我是 Luna 月野兔～最近在重构一个老项目，趁此机会把 Vue3 的 Composition API 重新梳理了一遍，分享给大家！' },
      { t: 'h2', v: '为什么要从 Options 切到 Composition' },
      { t: 'p', v: '当组件逻辑变复杂后，Options API 的 data/methods/computed 会让同一个功能的代码散落在四处，难以维护。Composition 的核心是「按功能组织代码」。' },
      { t: 'h2', v: 'ref vs reactive' },
      { t: 'code', lang: 'js', v: "import { ref, reactive } from 'vue'\n\n// ref 可以包装任意值，底层会自动判断是否需要深度代理\nconst count = ref(0)\nconst user = ref({ name: 'Luna' })\n\n// reactive 只接受对象/数组，本身就是响应式代理\nconst state = reactive({ count: 0, user: { name: 'Luna' } })" },
      { t: 'h2', v: '自己写一个 useCounter' },
      { t: 'code', lang: 'js', v: "export function useCounter(initial = 0) {\n  const count = ref(initial)\n  const inc = () => count.value++\n  const dec = () => count.value--\n  const reset = () => count.value = initial\n  return { count, inc, dec, reset }\n}" },
      { t: 'quote', v: 'Composition API 最棒的地方是逻辑复用比 Mixins 干净太多了！' }
    ]
  },
  {
    id: 'microservice-governance',
    author: 'chenmo',
    title: '微服务治理实战：熔断、限流与链路追踪',
    summary: '当服务数量从 3 个涨到 30 个，你需要一套完整的治理体系来防止雪崩。这篇文章从架构师视角分享落地经验。',
    category: 'Go 语言',
    slug: 'go',
    date: '2026-05-10',
    reading: 18,
    views: 2100,
    likes: 198,
    tags: ['微服务', 'Go', '架构'],
    cover: `${IMG}${enc(
      'minimal illustration of interconnected service mesh nodes with circuit breaker icons, dark teal background'
    )}&image_size=landscape_4_3`,
    content: [
      { t: 'p', v: '服务治理不是锦上添花，而是微服务架构的安全阀。没有治理的微服务，本质上只是把单体的复杂度分散到了网络上。' },
      { t: 'h2', v: '熔断：防止雪崩的第一道防线' },
      { t: 'p', v: '熔断器有三种状态：Closed（正常）、Open（熔断）、Half-Open（尝试恢复）。连续失败 N 次后打开，一段时间后放少量请求探测。' },
      { t: 'code', lang: 'go', v: "import 'github.com/sony/gobreaker'\n\nvar cb = gobreaker.NewCircuitBreaker(gobreaker.Settings{\n    Name:        'redis-cache',\n    MaxRequests: 3,\n    Interval:    10 * time.Second,\n    Timeout:     30 * time.Second,\n})\n\n// 调用受保护的资源\nresult, err := cb.Execute(func() (interface{}, error) {\n    return redis.Get(ctx, key).Result()\n})" },
      { t: 'h2', v: '限流：保护自己不被打垮' },
      { t: 'ul', items: ['令牌桶：允许突发流量，匀速补充令牌', '漏桶：严格匀速，削峰填谷', '滑动窗口：比固定窗口更平滑'] },
      { t: 'h2', v: '链路追踪' },
      { t: 'p', v: '把 trace_id 从入口一路透传到最底层，出问题时才能还原整个调用链。Go 里推荐用 OpenTelemetry + Jaeger。' }
    ]
  },
  {
    id: 'transformer-positional',
    author: 'xiaoyu',
    title: 'Transformer 的位置编码到底在编码什么',
    summary: '从 Sinusoidal 到 Rotary，从小白兔视角把位置编码这个看似简单实则精妙的设计讲透。',
    category: 'AI 与大模型',
    slug: 'ai',
    date: '2026-04-18',
    reading: 12,
    views: 1860,
    likes: 210,
    tags: ['Transformer', 'AI', 'LLM'],
    cover: `${IMG}${enc(
      'cute pastel illustration of a neural network rabbit with glowing attention heads, soft lavender background'
    )}&image_size=landscape_4_3`,
    content: [
      { t: 'p', v: '大家好我是小鱼同学！在读博期间天天和 Transformer 打交道，发现很多同学对位置编码一知半解，今天花时间整理一下。' },
      { t: 'h2', v: '为什么需要位置编码' },
      { t: 'p', v: 'Attention 本身是 permutation equivariant 的——打乱输入顺序，输出也会跟着打乱，但内容完全一样。模型无法知道「第 3 个 token 在第 5 个前面」。' },
      { t: 'h2', v: 'Sinusoidal 编码' },
      { t: 'code', lang: 'python', v: 'import numpy as np\n\ndef sinusoidal_pe(pos, d_model):\n    pe = np.zeros((pos, d_model))\n    position = np.arange(pos)[:, np.newaxis]\n    div_term = np.exp(\n        np.arange(0, d_model, 2) * -(np.log(10000.0) / d_model)\n    )\n    pe[:, 0::2] = np.sin(position * div_term)\n    pe[:, 1::2] = np.cos(position * div_term)\n    return pe' },
      { t: 'h2', v: 'RoPE 的精妙之处' },
      { t: 'p', v: '旋转位置编码（Rotary Position Embedding）把位置信息直接注入到 Q 和 K 里，让内积天然带有相对位置感知。这也是 Llama、Mistral 系列模型选择 RoPE 的原因。' },
      { t: 'quote', v: '好的位置编码，应该让模型轻松学到「距离」，而不是死记硬背「坐标」。' }
    ]
  },
  {
    id: 'docker-compose-dev',
    author: 'mike',
    title: '用 Docker Compose 搭建你的全栈开发环境',
    summary: '一份可以直接复用的 docker-compose.yml，包含 React + Node + MySQL + Redis + Nginx，开箱即用。',
    category: '后端开发',
    slug: 'docker',
    date: '2026-03-25',
    reading: 10,
    views: 1120,
    likes: 89,
    tags: ['Docker', 'DevOps', '全栈'],
    cover: `${IMG}${enc(
      'minimal flat illustration of stacked colorful docker containers connected with network lines, clean background'
    )}&image_size=landscape_4_3`,
    content: [
      { t: 'p', v: '每次换电脑重新配环境都是一场灾难？我把自己日常开发用的 compose 文件整理出来，开箱即用，希望能帮到你。' },
      { t: 'h2', v: '目录结构' },
      { t: 'code', lang: 'yaml', v: 'services:\n  frontend:\n    build: ./frontend\n    ports: ["3000:3000"]\n    depends_on: [backend]\n\n  backend:\n    build: ./backend\n    ports: ["8080:8080"]\n    environment:\n      - DB_HOST=mysql\n      - REDIS_HOST=redis\n    depends_on: [mysql, redis]\n\n  mysql:\n    image: mysql:8.0\n    volumes: ["mysql-data:/var/lib/mysql"]\n    environment:\n      MYSQL_ROOT_PASSWORD: root\n      MYSQL_DATABASE: app\n\n  redis:\n    image: redis:7-alpine\n\nvolumes:\n  mysql-data:' },
      { t: 'h2', v: '开发环境的坑' },
      { t: 'ul', items: ['不要把 node_modules 挂进容器里，版本会冲突', '热重载需要把宿主机目录挂进去', '数据库数据卷一定要命名，避免重建时丢失'] },
      { t: 'h2', v: '一键启动' },
      { t: 'code', lang: 'bash', v: 'docker compose up -d --build\ndocker compose logs -f backend' }
    ]
  },
  {
    id: 'css-grid-layout',
    author: 'luna',
    title: 'CSS Grid 不完全指南：10 个你必须知道的技巧',
    summary: '从 grid-template-areas 到 subgrid，Luna 带你一次性搞懂 CSS Grid 的核心概念和实用写法。',
    category: '前端开发',
    slug: 'frontend',
    date: '2026-02-14',
    reading: 8,
    views: 980,
    likes: 134,
    tags: ['CSS', '前端', '布局'],
    cover: `${IMG}${enc(
      'cute pastel illustration of a grid layout with colorful cells floating, soft pink background'
    )}&image_size=landscape_4_3`,
    content: [
      { t: 'p', v: 'Hi hi～又见面啦！今天来聊聊 CSS Grid，这个我日常写页面离不开的神器。' },
      { t: 'h2', v: 'Grid vs Flexbox' },
      { t: 'p', v: '一句话区分：Flex 是一维的（行或列），Grid 是二维的（行和列同时控制）。做整体页面布局选 Grid，局部对齐选 Flex。' },
      { t: 'code', lang: 'css', v: '.layout {\n  display: grid;\n  grid-template-columns: 240px 1fr 300px;\n  grid-template-rows: auto 1fr auto;\n  grid-template-areas:\n    "header header header"\n    "sidebar main ads"\n    "footer footer footer";\n  min-height: 100vh;\n}\n\n.header  { grid-area: header; }\n.sidebar { grid-area: sidebar; }\n.main    { grid-area: main; }\n.ads     { grid-area: ads; }\n.footer  { grid-area: footer; }' },
      { t: 'h2', v: 'auto-fit vs auto-fill' },
      { t: 'p', v: '两者都会自动创建列，但 auto-fit 在容器比内容宽时会拉伸子元素填满，auto-fill 则会保留空的轨道。做响应式卡片墙时 auto-fit 更常用。' },
      { t: 'quote', v: '学会 Grid 之后，我写布局再也没碰过 float。' }
    ]
  }
]
