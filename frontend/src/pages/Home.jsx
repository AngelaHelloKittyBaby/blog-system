import { ArticleCard, Banner, Reveal, SectionTitle, Sidebar } from '../components'
import { articles, siteStats } from '../data'
import { useProfile } from '../hooks'

export default function Home({ onOpen }) {
  const [profile] = useProfile()
  const latest = [...articles].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 5)

  return (
    <>
      <Banner />

      <div className="home-layout">
        <div className="home-main">
          <section className="section" id="latest">
            <SectionTitle
              no="01"
              title="最新文章"
              desc={`共 ${articles.length} 篇，记录每一次思考与踩坑。`}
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
              {siteStats.map(([label, value]) => (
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
