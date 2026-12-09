import { PageHead, Reveal, Sidebar } from '../components'
import { profile, siteStats, tagCloud } from '../data'

export default function About({ onOpen }) {
  const maxTag = Math.max(...tagCloud.map(([, n]) => n))

  return (
    <div className="home-layout">
      <div className="home-main">
        <section className="section">
          <PageHead kicker="ABOUT" title="关于我" desc="很高兴认识你，这里是我的小天地。" />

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

          <Reveal className="widget about-widget">
            <p className="widget-title">关注方向</p>
            <div className="tag-cloud">
              {tagCloud.map(([name, count]) => (
                <span key={name} style={{ fontSize: `${13 + (count / maxTag) * 9}px` }}>
                  {name}
                </span>
              ))}
            </div>
          </Reveal>

          <Reveal className="widget about-widget">
            <p className="widget-title">联系我</p>
            <ul className="contact-list">
              <li>
                <span>所在地</span>
                <i>{profile.location}</i>
              </li>
              <li>
                <span>邮箱</span>
                <i>angela@hello-kitty.dev</i>
              </li>
              <li>
                <span>状态</span>
                <i>正在认真写代码 · 欢迎交流</i>
              </li>
            </ul>
          </Reveal>
        </section>
      </div>

      <Sidebar onOpen={onOpen} />
    </div>
  )
}
