// Package password 封装密码的哈希与校验，统一用 bcrypt。
//
// 为什么用 bcrypt 而不是直接存明文 / MD5：
//   - 明文存储一旦数据库泄露，所有用户密码直接裸奔，绝对禁止。
//   - MD5/SHA 是「快哈希」，GPU 每秒能跑几十亿次，撞库成本极低。
//   - bcrypt 是「慢哈希」，内部自带盐值 + 可调成本因子，单次哈希耗时几十毫秒，
//     暴力破解的成本被拉高几个数量级，是密码存储的行业标准选择。
//
// 注意：bcrypt 有 72 字节长度上限，超长密码会被截断。
// 对个人博客场景够用；若要更严谨可在哈希前先做一次 SHA256 预处理，这里暂不引入。
package password

import "golang.org/x/crypto/bcrypt"

// Hash 把明文密码转成 bcrypt 哈希串，存进数据库的就是这个串。
// bcrypt.DefaultCost = 10，单次约 50~100ms，兼顾安全与登录体验。
func Hash(plain string) (string, error) {
	b, err := bcrypt.GenerateFromPassword([]byte(plain), bcrypt.DefaultCost)
	if err != nil {
		return "", err
	}
	return string(b), nil
}

// Verify 校验明文密码是否匹配已存的哈希。
// 用 bcrypt.CompareHashAndPassword 内部做「常量时间比较」，
// 避免通过响应耗时差异逐字节猜测密码（时序攻击）。
func Verify(plain, hash string) bool {
	return bcrypt.CompareHashAndPassword([]byte(hash), []byte(plain)) == nil
}
