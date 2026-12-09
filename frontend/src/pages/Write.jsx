import { useEffect, useRef, useState } from 'react'
import { Reveal } from '../components'
import { articles, categories, heroCover } from '../data'

const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))

const inline = (s) =>
  s
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, '<img src="$2" alt="$1" />')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*]+)\*/g, '$1<em>$2</em>')

function mdToHtml(md) {
  const html = []
  let list = ''
  let buf = []
  let inCode = false
  const flushList = () => {
    if (list) {
      html.push(`</${list}>`)
      list = ''
    }
  }

  for (const line of md.split('\n')) {
    const t = esc(line).trim()
    if (inCode) {
      if (t.startsWith('```')) {
        html.push(`<pre class="md-code"><code>${buf.join('\n')}</code></pre>`)
        buf = []
        inCode = false
      } else buf.push(esc(line))
      continue
    }
    if (t.startsWith('```')) {
      flushList()
      inCode = true
      continue
    }
    if (!t) {
      flushList()
      continue
    }

    const h = t.match(/^(#{1,4})\s+(.*)$/)
    if (h) {
      flushList()
      html.push(`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`)
      continue
    }
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(t)) {
      flushList()
      html.push('<hr />')
      continue
    }
    const q = t.match(/^&gt;\s?(.*)$/) || t.match(/^>\s?(.*)$/)
    if (q) {
      flushList()
      html.push(`<blockquote>${inline(q[1])}</blockquote>`)
      continue
    }
    const ul = t.match(/^[-*+]\s+(.*)$/)
    const ol = t.match(/^\d+[.)]\s+(.*)$/)
    if (ul || ol) {
      const want = ul ? 'ul' : 'ol'
      if (list !== want) {
        flushList()
        html.push(`<${want}>`)
        list = want
      }
      html.push(`<li>${inline((ul || ol)[1])}</li>`)
      continue
    }
    flushList()
    html.push(`<p>${inline(t)}</p>`)
  }
  flushList()
  if (inCode) html.push(`<pre class="md-code"><code>${buf.join('\n')}</code></pre>`)
  return html.join('\n')
}

const PLACEHOLDER = `# 在这里写下你的新文章

用 Markdown 记录灵感、踩坑与思考，右侧会实时渲染成最终效果。

## 二级标题

- 支持 **加粗**、*斜体*、\`行内代码\`
- 支持有序列表、引用、图片与分割线
- 支持插入表格

> 愿你写的每一行字，都被温柔以待。

\`\`\`js
const hello = () => console.log('Hello, Angela!')
\`\`\`

| 左对齐 | 居中对齐 | 右对齐 |
|:-------|:-------:|-------:|
| 内容1  | 内容2   | 内容3  |
`

const COVERS = [heroCover, ...articles.slice(0, 3).map((a) => a.cover)]

const TOOLS_ROW_1 = [
  { label: 'H1', tip: '一级标题', run: (ctx) => ctx.prefix('# ') },
  { label: 'H2', tip: '二级标题', run: (ctx) => ctx.prefix('## ') },
  { label: 'H3', tip: '三级标题', run: (ctx) => ctx.prefix('### ') },
  { sep: true },
  { label: 'B', tip: '加粗 (Ctrl+B)', run: (ctx) => ctx.insert('**', '**', '加粗文字'), strong: true },
  { label: 'I', tip: '斜体 (Ctrl+I)', run: (ctx) => ctx.insert('*', '*', '斜体文字'), em: true },
  { label: 'S', tip: '删除线', run: (ctx) => ctx.insert('~~', '~~', '删除文字') },
  { sep: true },
  { label: '❝', tip: '引用', run: (ctx) => ctx.prefix('> ') },
  { label: '≔', tip: '无序列表', run: (ctx) => ctx.prefix('- ') },
  { label: '1.', tip: '有序列表', run: (ctx) => ctx.prefix('1. ') },
  { label: '☑', tip: '任务列表', run: (ctx) => ctx.prefix('- [ ] ') },
  { sep: true },
  { label: '</>', tip: '行内代码', run: (ctx) => ctx.insert('`', '`', 'code') },
  { label: '■■', tip: '代码块', run: (ctx) => ctx.insert('\n```js\n', '\n```\n', '// code here') },
  { sep: true },
  { label: '🔗', tip: '链接', run: (ctx) => ctx.insert('[', '](https://)', '链接文字') },
  { label: '🖼', tip: '图片', run: (ctx) => ctx.insert('![', '](https://)', '图片描述') },
  { label: '📊', tip: '表格', run: (ctx) => ctx.insert('\n| 列1 | 列2 | 列3 |\n|:---|:---:|---:|\n| 内容 | 内容 | 内容 |\n') },
  { label: '—', tip: '分割线', run: (ctx) => ctx.insert('\n\n---\n\n') }
]

export default function Write() {
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [mode, setMode] = useState('split')
  const [cat, setCat] = useState(categories[1]?.[1] || 'all')
  const [tags, setTags] = useState([])
  const [tag, setTag] = useState('')
  const [summary, setSummary] = useState('')
  const [cover, setCover] = useState(COVERS[0])
  const [origin, setOrigin] = useState('original')
  const [when, setWhen] = useState('')
  const [savedAt, setSavedAt] = useState('')
  const [notice, setNotice] = useState('')
  const ref = useRef(null)

  const stamp = () => new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })

  useEffect(() => {
    if (!title && !content) return
    const id = setInterval(() => setSavedAt(stamp()), 25000)
    return () => clearInterval(id)
  }, [title, content])

  const focusAt = (from, to = from) =>
    requestAnimationFrame(() => {
      const el = ref.current
      if (!el) return
      el.focus()
      el.setSelectionRange(from, to)
    })

  const insert = (before, after = '', placeholder = '') => {
    const el = ref.current
    const s = el ? el.selectionStart : content.length
    const e = el ? el.selectionEnd : content.length
    const picked = content.slice(s, e) || placeholder
    setContent(content.slice(0, s) + before + picked + after + content.slice(e))
    focusAt(s + before.length, s + before.length + picked.length)
  }

  const prefix = (mark) => {
    const el = ref.current
    const s = el ? el.selectionStart : content.length
    const lineStart = content.lastIndexOf('\n', s - 1) + 1
    setContent(content.slice(0, lineStart) + mark + content.slice(lineStart))
    focusAt(s + mark.length)
  }

  const ctx = { insert, prefix }

  const addTag = () => {
    const v = tag.trim().replace(/^#/, '')
    if (v && !tags.includes(v) && tags.length < 8) setTags([...tags, v])
    setTag('')
  }

  const chars = content.replace(/\s/g, '').length
  const minutes = Math.max(1, Math.round(chars / 400))
  const paragraphs = content.split(/\n{2,}/).filter((s) => s.trim()).length

  const saveDraft = () => {
    setSavedAt(stamp())
    setNotice('草稿已保存到本地（演示界面，未接入后端）。')
  }

  const publish = () => {
    if (!title.trim()) {
      setNotice('请先填写文章标题。')
      return
    }
    if (!content.trim()) {
      setNotice('正文还是空的，写点内容再发布吧。')
      return
    }
    const catName = categories.find(([, s]) => s === cat)?.[0] || '未分类'
    setNotice(
      `《${title.trim()}》已提交到「${catName}」${tags.length ? ` · 标签 ${tags.join('、')}` : ''}（演示界面，未接入后端）。`
    )
  }

  return (
    <div className="csdn-editor">
      <div className="csdn-topbar">
        <div className="csdn-topbar-left">
          <a className="csdn-back" href="#/" title="返回首页">
            ← 返回
          </a>
          <input
            className="csdn-title"
            placeholder="在此输入文章标题，好的标题决定了阅读量 ✨"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>
        <div className="csdn-topbar-right">
          <span className="csdn-save-hint">{savedAt ? `自动保存于 ${savedAt}` : '尚未保存'}</span>
          <button className="csdn-btn csdn-btn-ghost" onClick={saveDraft}>
            存草稿
          </button>
          <button className="csdn-btn csdn-btn-primary" onClick={publish}>
            🚀 发布文章
          </button>
        </div>
      </div>

      {notice && <div className="csdn-notice">{notice}</div>}

      <div className="csdn-subbar">
        <div className="csdn-subbar-left">
          <span className="csdn-label">分类：</span>
          <div className="csdn-cat-picker">
            <select value={cat} onChange={(e) => setCat(e.target.value)}>
              {categories
                .filter(([, slug]) => slug !== 'all')
                .map(([name, slug]) => (
                  <option key={slug} value={slug}>
                    {name}
                  </option>
                ))}
            </select>
          </div>
          <div className="csdn-origin-switch">
            <button
              className={origin === 'original' ? 'on' : ''}
              onClick={() => setOrigin('original')}
            >
              原创
            </button>
            <button className={origin === 'reprint' ? 'on' : ''} onClick={() => setOrigin('reprint')}>
              转载
            </button>
          </div>
        </div>
        <div className="csdn-subbar-right">
          {[
            ['edit', '📝 纯编辑'],
            ['split', '☷ 编辑+预览'],
            ['preview', '👁 纯预览']
          ].map(([key, label]) => (
            <button
              key={key}
              className={`csdn-mode-btn${mode === key ? ' on' : ''}`}
              onClick={() => setMode(key)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="csdn-main">
        <div className="csdn-edit-area">
          {mode !== 'preview' && (
            <div className="csdn-toolbar">
              {TOOLS_ROW_1.map((tool, i) =>
                tool.sep ? (
                  <span key={`sep-${i}`} className="csdn-tool-sep" />
                ) : (
                  <button
                    key={tool.tip}
                    type="button"
                    title={tool.tip}
                    onClick={() => tool.run(ctx)}
                    className={`csdn-tool-btn${tool.strong ? ' bold' : ''}${tool.em ? ' italic' : ''}`}
                  >
                    {tool.label}
                  </button>
                )
              )}
              <span className="csdn-toolbar-spacer" />
              <span className="csdn-toolbar-stat">
                {chars} 字 · 约 {minutes} 分钟读完 · {paragraphs} 段
              </span>
            </div>
          )}

          <div className={`csdn-panes${mode === 'split' ? ' split' : mode === 'preview' ? ' preview-only' : ''}`}>
            {mode !== 'preview' && (
              <textarea
                ref={ref}
                className="csdn-editor"
                value={content}
                placeholder={PLACEHOLDER}
                spellCheck={false}
                onChange={(e) => setContent(e.target.value)}
              />
            )}
            {mode !== 'edit' && (
              <div className="csdn-preview">
                <div className="csdn-preview-label">📖 实时预览</div>
                <article className="prose" dangerouslySetInnerHTML={{ __html: mdToHtml(content) }} />
              </div>
            )}
          </div>
        </div>

        <aside className="csdn-sidebar">
          <Reveal className="csdn-panel">
            <h4>📂 发布设置</h4>

            <div className="csdn-field">
              <label>标签（回车添加，最多 8 个）</label>
              <input
                value={tag}
                placeholder="如：Go、性能优化、React"
                onChange={(e) => setTag(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    addTag()
                  }
                }}
              />
              {!!tags.length && (
                <div className="csdn-tag-list">
                  {tags.map((t) => (
                    <span className="csdn-tag" key={t}>
                      #{t}
                      <button onClick={() => setTags(tags.filter((x) => x !== t))}>✕</button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="csdn-field">
              <label>文章摘要（可选）</label>
              <textarea
                rows={3}
                value={summary}
                placeholder="一句话概括这篇文章的核心内容…"
                onChange={(e) => setSummary(e.target.value)}
              />
            </div>

            <div className="csdn-field">
              <label>封面图</label>
              <div className="csdn-cover-grid">
                {COVERS.map((src) => (
                  <button
                    key={src}
                    type="button"
                    className={cover === src ? 'on' : ''}
                    onClick={() => setCover(src)}
                  >
                    <img src={src} alt="封面预览" />
                  </button>
                ))}
              </div>
            </div>

            <div className="csdn-field">
              <label>定时发布（可留空）</label>
              <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
            </div>
          </Reveal>

          <Reveal className="csdn-panel csdn-panel-stat" delay={60}>
            <h4>📊 文章信息</h4>
            <ul className="csdn-stat-grid">
              <li>
                <span>总字数</span>
                <b>{chars}</b>
              </li>
              <li>
                <span>预计阅读</span>
                <b>{minutes} min</b>
              </li>
              <li>
                <span>段落数</span>
                <b>{paragraphs}</b>
              </li>
              <li>
                <span>标签数</span>
                <b>{tags.length}</b>
              </li>
            </ul>
            <p className="csdn-hint">
              💡 演示界面：内容仅保存在本地浏览器，未接入后端，发布不会真正写入文章列表。
            </p>
          </Reveal>
        </aside>
      </div>
    </div>
  )
}
