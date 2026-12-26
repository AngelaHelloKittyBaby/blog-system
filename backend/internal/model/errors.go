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
	ErrUsernameEmpty      = errors.New("用户名不能为空")
	ErrUsernameTooLong    = errors.New("用户名不能超过 64 字符")
	ErrUsernameTaken      = errors.New("用户名已被占用")
	ErrPasswordTooShort   = errors.New("密码至少 6 位")
	ErrInvalidCredentials = errors.New("用户名或密码错误") // 登录失败统一返回，避免枚举有效用户名

	// 分类相关
	ErrCategoryNameEmpty = errors.New("分类名不能为空")
	ErrCategorySlugEmpty = errors.New("分类 slug 不能为空")

	// 文章相关
	ErrArticleTitleEmpty       = errors.New("文章标题不能为空")
	ErrArticleContentEmpty     = errors.New("文章正文不能为空")
	ErrArticleCategoryRequired = errors.New("文章必须指定分类")

	// 评论相关
	ErrCommentContentEmpty   = errors.New("评论内容不能为空")
	ErrCommentTooLong        = errors.New("评论内容不能超过 1000 字")
	ErrCommentParentNotFound = errors.New("回复的评论不存在")
	ErrCommentParentMismatch = errors.New("不能回复其他文章的评论") // parent 评论必须和当前文章同属一篇
	ErrCommentParentNotTop   = errors.New("只能回复顶级评论")     // 限制最多两级，避免无限嵌套

	// 留言板相关
	ErrMessageContentEmpty   = errors.New("留言内容不能为空")
	ErrMessageTooLong        = errors.New("留言内容不能超过 1000 字")
	ErrMessageParentNotFound = errors.New("回复的留言不存在")
	ErrMessageParentNotTop   = errors.New("只能回复顶级留言")   // 留言板同样限制最多两级
	ErrMessageTargetRequired = errors.New("请指定这条留言的接收人") // 给某人留言，顶级留言必须带 target_user_id

	// 资料编辑相关
	ErrNicknameEmpty   = errors.New("昵称不能为空")
	ErrNicknameTooLong = errors.New("昵称不能超过 64 字")
	ErrBioTooLong      = errors.New("个人简介不能超过 500 字")

	// 通用
	ErrNotFound  = errors.New("资源不存在")
	ErrForbidden = errors.New("无权限操作该资源") // 越权访问/修改他人的文章
)
