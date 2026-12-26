import { ArticleCard, Banner, Reveal, SectionTitle, Sidebar } from '../components'
import { useProfile, resolveDisplayProfile } from '../hooks'
import { useAuth } from '../components'
import { useAsync } from '../api/hooks'
import { loadAllArticles, loadSiteStats } from '../api/store'

export default function Home({ onOpen }) {
  const [profile] = useProfile()
  const { user } = useAuth()
  // 首页「关于我」展示当前登录用户，未登录回退站长——和侧边栏、Header 保持同一口径
  const me = resolveDisplayProfile(user, profile)
  // 首页数据全部来自后端：最新文章列表 + 站点统计
  const [articles] = useAsync(loadAllArticles)
  const [siteStats] = useAsync(loadSiteStats)
  const list = articles || []
  const stats = siteStats || []
  // 后端列表已按发布时间倒序，这里再排一次保证「最新」语义稳定
  const latest = [...list].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 5)

  return (
    <>
      <Banner />

      <div className="home-layout">
        <div className="home-main">
          <section className="section" id="latest">
            <SectionTitle
              no="01"
              title="最新文章"
              desc={`共 ${list.length} 篇，记录每一次思考与踩坑。`}
            />
            <div className="article-list">
              {latest.map((a, i) => (
                <ArticleCard article={a} index={i} key={a.id} onOpen={onOpen} />
              ))}
            </div>
            <Reveal className="more-link">
              <a className="btn primary" href="#/archive">
                查看全部文章 →
              </a>
            </Reveal>
          </section>

          {/* 「关于我」展示的是当前登录用户；未登录没有用户，整块（含卡片与统计）不渲染 */}
          {user && (
          <section className="section" id="intro">
            <SectionTitle no="02" title="关于我" desc="一个热爱生活与技术的写作者。" />
            <Reveal className="about-card">
              <img className="avatar-lg" src={me.avatar} alt={me.name} />
              <h3>{me.name}</h3>
              <p className="role">{me.role}</p>
              <p className="bio">{me.bio}</p>
              <div className="socials">
                {me.socials.map(([name, icon]) => (
                  <span key={name} title={name}>
                    {icon}
                  </span>
                ))}
              </div>
            </Reveal>
            <div className="about-stats">
              {stats.map(([label, value]) => (
                <Reveal className="about-stat" key={label}>
                  <strong>{value.toLocaleString()}</strong>
                  <span>{label}</span>
                </Reveal>
              ))}
            </div>
          </section>
          )}
        </div>

        <Sidebar onOpen={onOpen} />
      </div>
    </>
  )
}
