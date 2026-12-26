import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './styles.css'
import {
  AuthProvider,
  BackToTop,
  Footer,
  Header,
  MusicPlayer,
  Petals,
  ProfileProvider,
  ScrollProgress,
  ThemeGear,
  useAuth
} from './components'
import Home from './pages/Home'
import Categories from './pages/Categories'
import Write from './pages/Write'
import Manage from './pages/Manage'
import Archive from './pages/Archive'
import About from './pages/About'
import ArticleDetail from './pages/ArticleDetail'
import Author from './pages/Author'
import Auth from './pages/Auth'
import MySaves from './pages/MySaves'
import ProfileEdit from './pages/ProfileEdit'
import Search from './pages/Search'
import { go, useHashRoute } from './hooks'

function App() {
  const route = useHashRoute()
  const [query, setQuery] = useState('') // Header 搜索框输入值（回车才跳搜索结果页）
  const { user, isAdmin, loading } = useAuth()

  // 路由守卫：
  //   #/write 需要登录（发布是否成功由后端 admin 校验兜底）
  //   #/manage 需要登录且是 admin，非 admin 直接弹回首页
  // 等会话恢复完成（loading 结束）后再判断，避免刷新时误判未登录。
  useEffect(() => {
    if (loading) return
    if (route.name === 'manage') {
      if (!user) {
        sessionStorage.setItem('blog.redirect', '/manage')
        go('/login')
      } else if (!isAdmin) {
        go('/')
      }
    } else if (route.name === 'write' && !user) {
      sessionStorage.setItem('blog.redirect', '/write')
      go('/login')
    } else if (route.name === 'favorites' && !user) {
      sessionStorage.setItem('blog.redirect', '/favorites')
      go('/login')
    } else if (route.name === 'profile' && !user) {
      sessionStorage.setItem('blog.redirect', '/profile')
      go('/login')
    } else if (route.name === 'about' && !user) {
      // 关于页是当前登录用户的个人资料页（含编辑），未登录没有用户信息，拦截回登录
      sessionStorage.setItem('blog.redirect', '/about')
      go('/login')
    }
  }, [route.name, user, isAdmin, loading])

  const openArticle = (article) => go(`/article/${article.id}`)

  // Header 搜索框输入：只更新输入框显示值，不立即跳转（回车才提交搜索）。
  const handleQuery = (value) => setQuery(value)

  // 回车提交：跳到搜索结果页 #/search?q=关键词，由后端做全文搜索
  const handleSearchSubmit = () => {
    const v = query.trim()
    if (!v) return
    go(`/search?q=${encodeURIComponent(v)}`)
  }

  // 在搜索页时把 URL 里的关键词同步回 Header 输入框（刷新 / 换词后保持一致）
  useEffect(() => {
    if (route.name === 'search' && route.query?.q !== undefined && route.query.q !== query) {
      setQuery(route.query.q)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route.name, route.query?.q])

  const renderPage = () => {
    switch (route.name) {
      case 'categories':
        return <Categories onOpen={openArticle} />
      case 'write':
        // 未登录时上面的 effect 会跳去登录，这里先不渲染，避免创作页一闪而过。
        // editId 有值时 Write 进入编辑模式（#/write/:id），无值是新建（#/write）
        return user ? <Write editId={route.id} /> : null
      case 'manage':
        // 非 admin 上面的 effect 已弹回首页，这里再兜一层
        return user && isAdmin ? <Manage /> : null
      case 'login':
        return <Auth mode="login" />
      case 'register':
        return <Auth mode="register" />
      case 'archive':
        return <Archive route={route} onOpen={openArticle} />
      case 'about':
        return <About onOpen={openArticle} />
      case 'article':
        return <ArticleDetail id={route.id} onOpen={openArticle} />
      case 'author':
        return <Author id={route.id} onOpen={openArticle} />
      case 'favorites':
        return <MySaves onOpen={openArticle} />
      case 'profile':
        return <ProfileEdit />
      case 'search':
        return <Search route={route} onOpen={openArticle} />
      default:
        return <Home onOpen={openArticle} />
    }
  }

  return (
    <div className="app">
      <ScrollProgress />
      <Petals />
      <Header query={query} onQuery={handleQuery} onSearch={handleSearchSubmit} route={route} />
      <main>{renderPage()}</main>
      <Footer />
      <MusicPlayer />
      <ThemeGear />
      <BackToTop />
    </div>
  )
}

createRoot(document.getElementById('root')).render(
  <AuthProvider>
    <ProfileProvider>
      <App />
    </ProfileProvider>
  </AuthProvider>
)
