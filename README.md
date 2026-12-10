# TechBlog 🎀

一个用 React + Go 搭建的全栈个人博客，支持多主题、Markdown 发文、互动功能（点赞/收藏/评论/留言）、作者主页联动。

## 技术栈

| 层 | 技术 | 版本 |
|----|------|------|
| 前端 | React + Vite | Node ≥ 18 |
| 前端样式 | 原生 CSS + CSS 变量主题 | 8 套内置主题 |
| 后端 | Go + Gin | Go ≥ 1.21 |
| 后端 ORM | GORM + MySQL 8 | utf8mb4 |
| 认证 | JWT + bcrypt | - |
| 配置 | godotenv (.env) | - |

---

## 目录结构

```
blogSystem/
├─ frontend/                  # 前端（React + Vite）
│  ├─ public/                 # 静态资源：头像、视频
│  ├─ src/
│  │  ├─ components/          # 组件按领域拆分：
│  │  │  ├─ articles.jsx     #   ArticleCard / Sidebar
│  │  │  ├─ layout.jsx       #   Header / Banner / Footer
│  │  │  ├─ motion.jsx       #   Reveal / 花瓣动画
│  │  │  ├─ music.jsx        #   音乐播放器 / 主题齿轮
│  │  │  ├─ profile.jsx      #   全局资料 Context
│  │  │  └─ index.jsx        #   统一出口
│  │  ├─ pages/               # 页面：Home / Archive / ArticleDetail / Author / About / Write 等
│  │  ├─ data.js              # 前端静态种子数据（待接 API）
│  │  ├─ lib/storage.js       # localStorage 工具
│  │  ├─ hooks.js             # 自定义 Hooks
│  │  ├─ styles.css           # 8 套主题 CSS 变量
│  │  └─ main.jsx             # 路由入口
│  └─ vite.config.js          # 代理 /api → :8080
│
└─ backend/                   # 后端（Gin + GORM + MySQL）
   ├─ cmd/main.go             # 启动入口：配置 → DB → 路由 → 监听
   ├─ internal/
   │  ├─ config/config.go     # 配置对象（.env + 校验 + DSN 拼接）
   │  ├─ database/db.go       # GORM 连接 + 连接池
   │  ├─ model/               # GORM 模型（User / Article / Category 等）
   │  ├─ repository/          # 数据访问层（接口 + gorm 实现）
   │  ├─ service/             # 业务逻辑（依赖注入接口）
   │  ├─ handler/             # HTTP 处理（解析 → 调 service → 响应）
   │  ├─ middleware/          # JWT / CORS / Logger / Recovery
   │  └─ dto/                 # 请求/响应结构体
   ├─ pkg/
   │  ├─ response/            # 统一 {code, message, data}
   │  └─ pagination/          # 分页参数/响应
   ├─ .env.example            # 配置模板（提交 Git）
   ├─ .env                    # 真实配置（.gitignore 忽略）
   └─ go.mod / go.sum
```

---

## 快速开始

### 1. MySQL 准备

确保 MySQL 8 已运行，创建数据库：

```sql
CREATE DATABASE blog CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
```

### 2. 后端启动

```powershell
cd backend
Copy-Item .env.example .env
# 编辑 .env 里的 DB_PASSWORD、JWT_SECRET
go mod tidy
go run ./cmd
```

健康检查：浏览器访问 `http://localhost:8080/api/health`

### 3. 前端启动

```powershell
cd frontend
npm install
npm run dev
```

打开 `http://localhost:5173`，Vite 已配置 `/api` 代理到后端。

---

## 后端架构（面向对象 + 依赖倒置）

### 核心分层

```
Handler → Service → Repository(interface) → GORM(implementation)
                │
                └──▶ Storage(interface) → LocalStorage / OSSStorage
```

| 层 | 只负责 | 不负责 |
|----|--------|--------|
| Handler | 解析参数、鉴权上下文、统一响应 | SQL、业务规则 |
| Service | 业务规则、事务编排 | HTTP 细节 |
| Repository | 纯数据存取 | 业务判断 |
| Model | 字段 + 自身不变量方法（如 Validate()） | 外部依赖 |
| Infrastructure | MySQL / 文件 / JWT 实现 | 被业务直连 |

### 依赖注入（main.go 装配）

所有 Service 通过构造函数注入接口，便于单测 mock：

```go
repo    := repository.NewArticleRepo(db)
storage := storage.NewLocal("uploads")
upload  := service.NewUploadService(storage, attachmentRepo)
article := service.NewArticleService(repo, tagSvc, upload)
handler := handler.NewArticleHandler(article)
```

### 统一响应体

所有接口返回：

```json
{
  "code": 0,
  "message": "ok",
  "data": {}
}
```

错误码约定：`0` 成功、`40001` 参数错误、`40101` 未登录、`40301` 无权限、`40401` 不存在、`50001` 服务端错误。

---

## 环境变量说明

| 变量 | 用途 | 默认值 |
|------|------|--------|
| `APP_ENV` | 运行环境（dev/prod） | dev |
| `PORT` | HTTP 监听端口 | 8080 |
| `DB_HOST` | MySQL 主机 | 127.0.0.1 |
| `DB_PORT` | MySQL 端口 | 3306 |
| `DB_USER` | MySQL 用户名 | root |
| `DB_PASSWORD` | MySQL 密码 | （必填） |
| `DB_NAME` | MySQL 数据库名 | blog |
| `JWT_SECRET` | JWT 签名密钥 | （必填，生产换长串） |
| `UPLOAD_DIR` | 图片上传本地存储目录 | uploads |

---

## 开发路线图

| 阶段 | 内容 | 状态 |
|------|------|------|
| M1 | 骨架：配置、Gin 引擎、健康检查 | ✅ 已完成 |
| M2 | 只读接口：articles / categories / authors / profile | 🚧 下一步 |
| M3 | 认证：注册/登录/JWT 中间件 + 图片上传 | ⏳ |
| M4 | 写操作：发文、点赞、收藏、评论、留言、资料编辑 | ⏳ |
| M5 | 部署：Docker / Nginx / 可选 Redis 缓存 | ⏳ |

---

## License

MIT
