package middleware

import (
	"net/http"
	"strconv"
	"sync"
	"time"

	"blog/backend/pkg/response"
	"github.com/gin-gonic/gin"
)

type rateLimitEntry struct {
	windowStart time.Time
	count       int
}

// RateLimit 按客户端 IP 限制固定时间窗口内的请求次数。
func RateLimit(limit int, window time.Duration) gin.HandlerFunc {
	var mu sync.Mutex
	clients := make(map[string]rateLimitEntry)
	lastCleanup := time.Now()

	return func(c *gin.Context) {
		now := time.Now()
		ip := c.ClientIP()

		mu.Lock()
		if now.Sub(lastCleanup) >= window {
			for clientIP, entry := range clients {
				if now.Sub(entry.windowStart) >= window {
					delete(clients, clientIP)
				}
			}
			lastCleanup = now
		}

		entry := clients[ip]
		if entry.windowStart.IsZero() || now.Sub(entry.windowStart) >= window {
			entry = rateLimitEntry{windowStart: now}
		}
		entry.count++
		clients[ip] = entry
		allowed := entry.count <= limit
		mu.Unlock()

		if !allowed {
			c.Header("Retry-After", formatRetryAfter(window))
			response.Fail(c, http.StatusTooManyRequests, http.StatusTooManyRequests, "请求过于频繁，请稍后重试")
			c.Abort()
			return
		}
		c.Next()
	}
}

func formatRetryAfter(window time.Duration) string {
	seconds := int(window.Seconds())
	if seconds < 1 {
		return "1"
	}
	return strconv.Itoa(seconds)
}
