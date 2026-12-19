import { ArticleCard, Banner, Reveal, SectionTitle, Sidebar } from '../components'
import { useProfile } from '../hooks'
import { useAsync } from '../api/hooks'
import { loadAllArticles, loadSiteStats } from '../api/store'

export default function Home({ onOpen }) {
  const [profile] = useProfile()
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
              <a className="btn primary" href="#/articles">
                查看全部文章 →
              </a>
            </Reveal>
          </section>

          <section className="section" id="intro">
            <SectionTitle no="02" title="关于我" desc="一个热爱生活与技术的写作者。" />
            <Reveal className="about-card">
              <img className="avatar-lg" src={profile.avatar} alt={profile.name} />
              <h3>{profile.name}</h3>
              <p className="role">{profile.role}</p>
              <p className="bio">{profile.bio}</p>
              <div className="socials">
                {profile.socials.map(([name, icon]) => (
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
        </div>

        <Sidebar onOpen={onOpen} />
      </div>
    </>
  )
}
