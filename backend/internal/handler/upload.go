package handler

import (
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	"blog/backend/internal/middleware"
	"blog/backend/pkg/response"

	"github.com/gin-gonic/gin"
)

// 头像上传的限制：
//   - 最大 2MB
//   - 只允许 jpg / png / gif / webp（扩展名 + MIME 双校验，防改后缀）
const (
	maxAvatarSize = 2 << 20 // 2 MB
	maxCoverSize  = 10 << 20
	maxMusicSize  = 20 << 20
	avatarDir     = "./uploads/avatars"
	coverDir      = "./uploads/covers"
	musicDir      = "./uploads/music"
)

var allowedAvatarExt = map[string]bool{
	".jpg": true, ".jpeg": true, ".png": true, ".gif": true, ".webp": true,
}
var allowedAvatarMIME = map[string]bool{
	"image/jpeg": true, "image/png": true, "image/gif": true, "image/webp": true,
}

var allowedCoverMIME = map[string]bool{
	"image/jpeg": true, "image/png": true, "image/gif": true, "image/webp": true,
}

// UploadHandler 文件上传入口（目前只做头像）。不依赖 service，逻辑内聚在 handler。
type UploadHandler struct{}

// NewUploadHandler 构造函数。
func NewUploadHandler() *UploadHandler { return &UploadHandler{} }

// Avatar 处理 POST /api/upload/avatar（multipart/form-data，字段名 avatar，需登录）。
// 校验类型 + 大小 → 存到本地 uploads/avatars/ → 返回可访问 URL /uploads/avatars/<file>。
// 前端拿到 URL 后填进资料表单的 avatar 字段，再随 PUT /api/profile/me 一起保存。
func (h *UploadHandler) Avatar(c *gin.Context) {
	h.upload(c, "avatar", avatarDir, "/uploads/avatars/", maxAvatarSize, allowedAvatarExt, allowedAvatarMIME, "图片大小不能超过 2MB", "只支持 jpg / png / gif / webp 格式图片")
}

func (h *UploadHandler) Cover(c *gin.Context) {
	h.upload(c, "cover", coverDir, "/uploads/covers/", maxCoverSize, allowedAvatarExt, allowedCoverMIME, "封面图片不能超过 10MB", "只支持 jpg / png / gif / webp 格式图片")
}

func (h *UploadHandler) Music(c *gin.Context) {
	h.upload(c, "music", musicDir, "/uploads/music/", maxMusicSize, map[string]bool{".mp3": true}, map[string]bool{"audio/mpeg": true, "audio/mp3": true, "application/octet-stream": true}, "MP3 文件不能超过 20MB", "只支持 MP3 格式")
}

func (h *UploadHandler) upload(c *gin.Context, field, dir, urlPrefix string, maxSize int64, extensions, mimeTypes map[string]bool, sizeError, typeError string) {
	file, err := c.FormFile(field)
	if err != nil {
		response.Fail(c, http.StatusBadRequest, response.CodeBadRequest, "请选择要上传的文件")
		return
	}

	// 2. 大小校验（multipart 头声明的 Size，足够拦住浏览器正常上传的超限文件）
	if file.Size > maxSize {
		response.Fail(c, http.StatusBadRequest, response.CodeBadRequest, sizeError)
		return
	}

	// 3. 类型校验：扩展名 + Content-Type 双保险
	ext := strings.ToLower(filepath.Ext(file.Filename))
	mime := file.Header.Get("Content-Type")
	if !extensions[ext] || !mimeTypes[mime] {
		response.Fail(c, http.StatusBadRequest, response.CodeBadRequest, typeError)
		return
	}

	// 4. 生成唯一文件名：uid + 时间戳 + 6 字节随机串，避免重名覆盖
	uid := middleware.CurrentUserID(c)
	randBytes := make([]byte, 6)
	if _, err := rand.Read(randBytes); err != nil {
		response.Fail(c, http.StatusInternalServerError, response.CodeServerError, "生成文件名失败")
		return
	}
	filename := fmt.Sprintf("%d_%d_%s%s", uid, time.Now().UnixNano(), hex.EncodeToString(randBytes), ext)

	// 5. 确保目录存在（幂等，每次上传调用开销可忽略）
	if err := os.MkdirAll(dir, 0o755); err != nil {
		response.Fail(c, http.StatusInternalServerError, response.CodeServerError, "创建目录失败")
		return
	}
	dst := filepath.Join(dir, filename)

	// 6. 保存到本地
	src, err := file.Open()
	if err != nil {
		response.Fail(c, http.StatusInternalServerError, response.CodeServerError, "读取上传文件失败")
		return
	}
	defer src.Close()
	out, err := os.Create(dst)
	if err != nil {
		response.Fail(c, http.StatusInternalServerError, response.CodeServerError, "保存文件失败")
		return
	}
	defer out.Close()
	if _, err := io.Copy(out, src); err != nil {
		_ = os.Remove(dst)
		response.Fail(c, http.StatusInternalServerError, response.CodeServerError, "写入文件失败")
		return
	}

	// 7. 返回可访问 URL（main.go 里 r.Static("/uploads", "./uploads") 已暴露该目录）
	response.OK(c, gin.H{"url": urlPrefix + filename})
}
