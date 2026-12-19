// 前端统一请求客户端
// ------------------------------------------------------------------
// 后端所有接口都返回统一响应体：{ code, message, data }
//   code === 0  表示成功，这里把 data 直接返回给调用方
//   code !== 0  表示业务失败，抛出 ApiError（携带 code / message），
//               组件层可统一做错误提示或按 code 分流（如 40101 跳登录）
//
// 所有请求默认走同源路径（如 /api/articles），由 vite 代理转发到 :8080，
// 生产环境由 Nginx 转发，因此前端代码里不需要写死后端地址。
//
// 如果 localStorage 里存了登录 token（M3 登录后写入），会自动带上
// Authorization: Bearer <token>；没有 token 时完全不影响只读接口。

const BASE = ''

function getToken() {
  return localStorage.getItem('blog.token') || ''
}

// 自定义错误类型，方便调用方用 e.code 判断业务错误码
export class ApiError extends Error {
  constructor(code, message) {
    super(message || '请求失败')
    this.name = 'ApiError'
    this.code = code
  }
}

/**
 * 发起请求
 * @param {string} path  相对路径，如 '/api/articles'
 * @param {object} opts  { method, body（对象，会自动 JSON 序列化）, headers }
 * @returns {Promise<any>} 后端响应里的 data 字段
 */
export async function request(path, opts = {}) {
  const { method = 'GET', body, headers = {} } = opts

  const finalHeaders = { ...headers }
  const token = getToken()
  if (token) finalHeaders.Authorization = `Bearer ${token}`

  const init = { method, headers: finalHeaders }
  if (body !== undefined) {
    finalHeaders['Content-Type'] = 'application/json'
    init.body = JSON.stringify(body)
  }

  let res
  try {
    res = await fetch(BASE + path, init)
  } catch (e) {
    // 网络层错误（后端没启动、断网等）
    throw new ApiError(-1, '网络异常，请检查后端服务是否启动')
  }

  // 尝试解析 JSON；非 JSON 响应（如 404 纯文本）也包装成错误
  let json
  try {
    json = await res.json()
  } catch {
    throw new ApiError(res.status, `HTTP ${res.status}`)
  }

  if (json.code !== 0) {
    throw new ApiError(json.code, json.message || '请求失败')
  }
  return json.data
}
