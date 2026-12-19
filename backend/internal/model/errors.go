package model

import (
	"errors"
)

// 领域错误集合：所有业务层可能返回的"已知错误"。
// 集中定义在这里，调用方用 errors.Is 判断类型。
//
// 为什么集中定义？
// 1. handler 看到 model.ErrNotFound 就能返回 404，不需要知道底层怎么实现的
// 2. 错误类型可枚举，新增错误一目了然
// 3. 单测里可以用 errors.Is(err, model.ErrUsernameTaken) 做精确断言
// ErrUsernameEmpty 是用户名为空的错误。
var (
	// 用户名相关
	ErrUsernameEmpty    = errors.New("用户名不能为空")
	ErrUsernameTooLong  = errors.New("用户名不能超过 64 字符")
	ErrUsernameTaken    = errors.New("用户名已被占用")
	ErrPasswordTooShort = errors.New("密码至少 6 位")

	// 分类相关
	ErrCategoryNameEmpty = errors.New("分类名不能为空")
	ErrCategorySlugEmpty = errors.New("分类 slug 不能为空")

	// 文章相关
	ErrArticleTitleEmpty       = errors.New("文章标题不能为空")
	ErrArticleContentEmpty     = errors.New("文章正文不能为空")
	ErrArticleCategoryRequired = errors.New("文章必须指定分类")

	// 通用
	ErrNotFound = errors.New("资源不存在")
)
