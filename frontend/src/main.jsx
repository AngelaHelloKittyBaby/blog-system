import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import './styles.css'
import {
  BackToTop,
  Footer,
  Header,
  MusicPlayer,
  Petals,
  ProfileProvider,
  ScrollProgress,
  ThemeGear
} from './components'
import Home from './pages/Home'
import Articles from './pages/Articles'
import Categories from './pages/Categories'
import Write from './pages/Write'
import Archive from './pages/Archive'
import About from './pages/About'
import ArticleDetail from './pages/ArticleDetail'
import Author from './pages/Author'
import { go, useHashRoute } from './hooks'

function App() {
  const route = useHashRoute()
  const [query, setQuery] = useState('')
  const [active, setActive] = useState('all')

  const openArticle = (article) => go(`/article/${article.id}`)

  const handleQuery = (value) => {
    setQuery(value)
    if (route.name !== 'articles') go('/articles')
  }

  const renderPage = () => {
    switch (route.name) {
      case 'articles':
        return (
          <Articles
            query={query}
            active={active}
            onActive={setActive}
            onClearQuery={() => setQuery('')}
            onOpen={openArticle}
          />
        )
      case 'categories':
        return <Categories onPick={setActive} onOpen={openArticle} />
      case 'write':
        return <Write />
      case 'archive':
        return <Archive onOpen={openArticle} />
      case 'about':
        return <About onOpen={openArticle} />
      case 'article':
        return <ArticleDetail id={route.id} onOpen={openArticle} />
      case 'author':
        return <Author id={route.id} onOpen={openArticle} />
      default:
        return <Home onOpen={openArticle} />
    }
  }

  return (
    <div className="app">
      <ScrollProgress />
      <Petals />
      <Header query={query} onQuery={handleQuery} route={route} />
      <main>{renderPage()}</main>
      <Footer />
      <MusicPlayer />
      <ThemeGear />
      <BackToTop />
    </div>
  )
}

createRoot(document.getElementById('root')).render(
  <ProfileProvider>
    <App />
  </ProfileProvider>
)
