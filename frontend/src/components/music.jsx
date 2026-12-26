import { useEffect, useMemo, useRef, useState } from 'react'
import { COLOR_THEMES, useTheme } from '../hooks'
import { heroCover, playlist } from '../data'
import { api } from '../api'
import { useAuth } from './auth'

const MUSIC_STORAGE_KEY = 'blog.customMusic'
const loadCustomTracks = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(MUSIC_STORAGE_KEY) || '[]')
    return Array.isArray(saved) ? saved : []
  } catch {
    return []
  }
}

// 播放时飘出的音符字符池
const NOTE_CHARS = ['🎵', '♪', '♫', '🎶', '♩', '♬', '❀', '✿']

// 按留言数量生成音符轨迹：留言越多，音符越多
function buildNotes(list) {
  const items = list.slice(0, 20)
  return items.map((m, i) => {
    const t = i / Math.max(1, items.length - 1)
    return {
      msg: m,
      char: NOTE_CHARS[i % NOTE_CHARS.length],
      x: `${-(12 + t * 76)}vw`,
      y: `${-(42 + (i % 3) * 17)}vh`,
      rot: `${(i % 2 ? 1 : -1) * (16 + (i % 3) * 12)}deg`,
      delay: `${(i % 6) * 0.45}s`,
      duration: `${11 + (i % 4) * 1.6}s`,
      size: `${30 + (i % 3) * 12}px`
    }
  })
}

// 右下角播放按钮：悬浮时歌名抽屉滑出，播放时按当前作者留言数量飘出音符
export function MusicPlayer() {
  const { user } = useAuth()
  const [playing, setPlaying] = useState(false)
  const [custom, setCustom] = useState(loadCustomTracks)
  const [index, setIndex] = useState(0)
  const [messages, setMessages] = useState([])
  const audioRef = useRef(null)
  const fileRef = useRef(null)

  useEffect(() => {
    let active = true
    const refresh = async () => {
      try {
        const targetUserId = user?.id
        if (!targetUserId) {
          if (active) setMessages([])
          return
        }
        const list = await api.listMessages({ user_id: targetUserId })
        if (active) {
          setMessages((Array.isArray(list) ? list : []).map((message) => ({
            name: message.author?.nickname || '访客',
            text: message.content
          })))
        }
      } catch {
        if (active) setMessages([])
      }
    }
    refresh()
    window.addEventListener('hashchange', refresh)
    window.addEventListener('guestbook:update', refresh)
    return () => {
      active = false
      window.removeEventListener('hashchange', refresh)
      window.removeEventListener('guestbook:update', refresh)
    }
  }, [user?.id])

  const tracks = useMemo(
    () => [...playlist.map((t) => ({ ...t, cover: t.cover || heroCover, src: '' })), ...custom],
    [custom]
  )
  const track = tracks[Math.min(index, tracks.length - 1)]

  // 有音频源时真正播放；示例曲目没有音频文件，只驱动音符动画
  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    if (!track.src) {
      audio.pause()
      return
    }
    if (audio.getAttribute('src') !== track.src) audio.src = track.src
    if (playing) audio.play().catch(() => {})
    else audio.pause()
  }, [playing, track.src])

  const notes = useMemo(() => buildNotes(messages), [messages])

  const toggle = () => setPlaying((v) => !v)
  const step = (d) => setIndex((i) => (i + d + tracks.length) % tracks.length)

  const onUpload = async (e) => {
    const file = e.target.files && e.target.files[0]
    if (!file) return
    e.target.value = ''
    try {
      const result = await api.uploadMusic(file)
      const item = {
      title: file.name.replace(/\.mp3$/i, ''),
      artist: '本地上传',
      cover: heroCover,
        src: result.url
      }
      setCustom((list) => {
        const next = [...list, item]
        localStorage.setItem(MUSIC_STORAGE_KEY, JSON.stringify(next))
        return next
      })
      setIndex(playlist.length + custom.length)
      setPlaying(true)
    } catch (error) {
      window.alert(error.message || 'MP3 上传失败')
    }
  }

  return (
    <>
      {playing && (
        <div className="notes" aria-hidden="true">
          {notes.map((n, i) => (
            <span
              key={i}
              className="note"
              style={{
                '--x': n.x,
                '--y': n.y,
                '--rot': n.rot,
                '--delay': n.delay,
                '--dur': n.duration,
                '--size': n.size
              }}
            >
              <span className="note-glyph">{n.char}</span>
              <span className="note-tip">
                <b>{n.msg.name}</b>
                <i>{n.msg.text}</i>
              </span>
            </span>
          ))}
        </div>
      )}

      <div className="music-widget">
        {/* 抽屉：悬浮 / 聚焦时从播放按钮左侧滑出，显示歌名 */}
        <div className="music-drawer">
          <div className="music-info">
            <strong title={track.title}>{track.title}</strong>
            <small>{track.artist}</small>
          </div>
          <button
            className="music-upload"
            onClick={() => fileRef.current && fileRef.current.click()}
            aria-label="上传 MP3"
            title="上传本地 MP3"
          >
            ⤒
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="audio/mpeg,audio/mp3,.mp3"
            onChange={onUpload}
            hidden
          />
        </div>

        <button
          className={`music-play-btn${playing ? ' playing' : ''}`}
          onClick={toggle}
          aria-label={playing ? '暂停' : '播放'}
          title={playing ? '暂停' : '播放'}
        >
          {playing ? '❚❚' : '▶'}
        </button>

        <audio ref={audioRef} onEnded={() => step(1)} />
      </div>
    </>
  )
}

// 右下角旋转齿轮：点开选择主题颜色，全站统一换肤
export function ThemeGear() {
  const [theme, changeTheme] = useTheme()
  const [open, setOpen] = useState(false)
  return (
    <>
      {open && (
        <div className="theme-panel">
          <p className="theme-panel-title">主题颜色</p>
          <div className="theme-options">
            {COLOR_THEMES.map((t) => (
              <button
                key={t.id}
                className={`theme-option${theme === t.id ? ' active' : ''}`}
                onClick={() => changeTheme(t.id)}
              >
                <span className="theme-swatch" style={{ background: t.swatch }} />
                <span>{t.name}</span>
                {theme === t.id && <em>✓</em>}
              </button>
            ))}
          </div>
        </div>
      )}
      <button
        className={`theme-gear${open ? ' open' : ''}`}
        onClick={() => setOpen((v) => !v)}
        aria-label="主题设置"
        title="主题设置"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="3.2" />
          <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1.11-1.55 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09a1.7 1.7 0 0 0 1.55-1.11 1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34H9a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87V9a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.51 1z" />
        </svg>
      </button>
    </>
  )
}
