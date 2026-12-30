import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import AdminHeader, { ADMIN_CONTAINER } from './AdminHeader.jsx'
import { adminEmail, adminToken, useAdminLogout } from './adminAuth.js'
import { BLOG_CATEGORIES, blogApi, renderMarkdown } from '../../lib/blog.js'

const EMPTY = {
  title: '',
  slug: '',
  excerpt: '',
  content: '',
  cover_image_url: '',
  cover_image_alt: '',
  author_name: 'PluggPress',
  author_url: '',
  is_guest_post: false,
  sponsored_links: false,
  tags: '',
  category: '',
  seo_title: '',
  seo_description: '',
  canonical_url: '',
  status: 'draft',
}

const slugify = (text) =>
  String(text || '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120)

const input =
  'w-full bg-white/[0.04] border border-white/10 focus:border-amber-400/50 rounded-lg px-3 py-2 text-sm text-white placeholder-white/25 outline-none transition-colors'

function Field({ label, hint, children, count, max }) {
  return (
    <label className="block">
      <span className="flex items-baseline justify-between gap-2 text-xs font-semibold uppercase tracking-wider text-white/50 mb-1.5">
        {label}
        {max ? (
          <span className={`normal-case tracking-normal font-normal ${count > max ? 'text-red-400' : 'text-white/30'}`}>
            {count}/{max}
          </span>
        ) : null}
      </span>
      {children}
      {hint && <span className="block mt-1 text-xs text-white/30">{hint}</span>}
    </label>
  )
}

export default function AdminBlogEditor() {
  const { id } = useParams()
  const isNew = !id
  const navigate = useNavigate()
  const logout = useAdminLogout()
  const contentRef = useRef(null)
  const [form, setForm] = useState(EMPTY)
  const [saved, setSaved] = useState(null) // last saved post from the API
  const [slugTouched, setSlugTouched] = useState(false)
  // 'split' (write + live preview side by side) is the default on wide screens.
  const [tab, setTab] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia?.('(min-width: 1280px)').matches ? 'split' : 'write'
  )
  const [loading, setLoading] = useState(!isNew)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState({ type: '', text: '' })

  useEffect(() => {
    const token = adminToken()
    if (!token) {
      navigate('/admin/login')
      return
    }
    if (isNew) return
    blogApi
      .adminGet(token, id)
      .then(({ post }) => {
        setSaved(post)
        setSlugTouched(true)
        setForm({
          ...EMPTY,
          ...Object.fromEntries(Object.entries(post).filter(([k]) => k in EMPTY).map(([k, v]) => [k, v ?? EMPTY[k]])),
          tags: (post.tags || []).join(', '),
        })
      })
      .catch((err) => (err.status === 401 ? logout() : setMessage({ type: 'error', text: err.message })))
      .finally(() => setLoading(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  const set = (key) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value
    setForm((f) => {
      const next = { ...f, [key]: value }
      if (key === 'title' && !slugTouched) next.slug = slugify(value)
      // Paid guest posts should mark their outbound links as sponsored (Google's rule).
      if (key === 'is_guest_post' && value && !saved) next.sponsored_links = true
      return next
    })
  }

  const preview = useMemo(
    () => (tab !== 'write' ? renderMarkdown(form.content, { sponsored: form.sponsored_links }) : ''),
    [tab, form.content, form.sponsored_links]
  )

  const insertAtCursor = (snippet) => {
    const el = contentRef.current
    const start = el ? el.selectionStart : form.content.length
    const end = el ? el.selectionEnd : form.content.length
    const content = form.content.slice(0, start) + snippet + form.content.slice(end)
    setForm((f) => ({ ...f, content }))
    requestAnimationFrame(() => {
      if (!el) return
      el.focus()
      el.selectionStart = el.selectionEnd = start + snippet.length
    })
  }

  const insertImage = () => {
    const url = window.prompt('Image address (https://…)')
    if (!url) return
    if (!/^https?:\/\//i.test(url.trim())) {
      window.alert('Use a full image link starting with https://')
      return
    }
    const alt = window.prompt('Describe the image (alt text, helps SEO)') || ''
    insertAtCursor(`\n![${alt.replace(/[[\]]/g, '')}](${url.trim()})\n`)
  }

  const insertLink = () => {
    const url = window.prompt('Link address (https://…)')
    if (!url) return
    const el = contentRef.current
    const selected = el ? form.content.slice(el.selectionStart, el.selectionEnd) : ''
    const text = selected || window.prompt('Link text') || url
    insertAtCursor(`[${text}](${url.trim()})`)
  }

  const save = async (status) => {
    setSaving(true)
    setMessage({ type: '', text: '' })
    const body = {
      ...form,
      status,
      tags: form.tags,
      slug: form.slug || slugify(form.title),
    }
    try {
      const token = adminToken()
      const { post } = isNew ? await blogApi.create(token, body) : await blogApi.update(token, id, body)
      setSaved(post)
      setForm((f) => ({ ...f, slug: post.slug, status: post.status }))
      setSlugTouched(true)
      setMessage({
        type: 'ok',
        text: post.status === 'published' ? 'Published. It is live on the blog.' : 'Saved as a draft.',
      })
      if (isNew) navigate(`/admin/blog/${post.id}`, { replace: true })
    } catch (err) {
      if (err.status === 401) return logout()
      setMessage({ type: 'error', text: err.message })
    } finally {
      setSaving(false)
    }
  }

  const description = form.seo_description || form.excerpt
  const isPublished = saved?.status === 'published'

  return (
    <>
      <Helmet>
        <title>{isNew ? 'New post' : 'Edit post'} — Admin — PluggPress</title>
        <meta name="robots" content="noindex" />
      </Helmet>

      <div className="pp-admin min-h-screen bg-[#08080b] text-white">
        <AdminHeader email={adminEmail()} />

        <main className={`${ADMIN_CONTAINER} py-8 sm:py-10`}>
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <Link to="/admin/blog" className="text-xs text-white/40 hover:text-white">
                ← All posts
              </Link>
              <h1 className="mt-1 text-2xl font-bold">{isNew ? 'New post' : 'Edit post'}</h1>
            </div>
            <div className="flex items-center gap-2">
              {isPublished && (
                <a
                  href={`/blog/${saved.slug}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sm text-white/60 hover:text-white px-3 py-2"
                >
                  View live ↗
                </a>
              )}
              <button
                onClick={() => save('draft')}
                disabled={saving || loading}
                className="px-4 py-2 border border-white/15 hover:border-white/40 rounded-lg text-sm font-semibold disabled:opacity-40"
              >
                {isPublished ? 'Unpublish' : 'Save draft'}
              </button>
              <button
                onClick={() => save('published')}
                disabled={saving || loading}
                className="px-4 py-2 bg-amber-400 hover:bg-amber-300 text-black rounded-lg text-sm font-bold disabled:opacity-40"
              >
                {isPublished ? 'Update' : 'Publish'}
              </button>
            </div>
          </div>

          {message.text && (
            <div
              className={`mb-6 p-3 rounded-lg text-sm border ${
                message.type === 'error'
                  ? 'bg-red-500/10 border-red-500/30 text-red-400'
                  : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
              }`}
            >
              {message.text}
            </div>
          )}

          {loading ? (
            <p className="text-white/40 text-sm">Loading…</p>
          ) : (
            <div className="grid lg:grid-cols-[1fr_300px] 2xl:grid-cols-[1fr_360px] gap-8">
              {/* Main column */}
              <div className="space-y-5 min-w-0">
                <Field label="Title" count={form.title.length} max={300}>
                  <input className={`${input} text-base font-semibold`} value={form.title} onChange={set('title')} placeholder="How to get your song on Genius" />
                </Field>

                <Field label="URL" hint={`pluggpress.com/blog/${form.slug || slugify(form.title) || '…'}${isPublished ? ' — changing it breaks existing links' : ''}`}>
                  <input
                    className={input}
                    value={form.slug}
                    onChange={(e) => {
                      setSlugTouched(true)
                      setForm((f) => ({ ...f, slug: slugify(e.target.value) }))
                    }}
                    placeholder="auto from the title"
                  />
                </Field>

                <Field label="Excerpt" hint="Shown on the blog list and used as the Google description unless you set one below." count={form.excerpt.length} max={1000}>
                  <textarea className={`${input} h-20 resize-y`} value={form.excerpt} onChange={set('excerpt')} />
                </Field>

                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                    <span className="text-xs font-semibold uppercase tracking-wider text-white/50">Article</span>
                    <div className="flex items-center gap-1 text-xs">
                      {tab !== 'preview' && (
                        <>
                          <button type="button" onClick={() => insertAtCursor('\n## ')} className="px-2 py-1 rounded hover:bg-white/10 text-white/60">
                            Heading
                          </button>
                          <button type="button" onClick={insertLink} className="px-2 py-1 rounded hover:bg-white/10 text-white/60">
                            Link
                          </button>
                          <button type="button" onClick={insertImage} className="px-2 py-1 rounded hover:bg-white/10 text-white/60">
                            Image
                          </button>
                          <span className="mx-1 text-white/15">|</span>
                        </>
                      )}
                      {['write', 'split', 'preview'].map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setTab(t)}
                          className={`px-2.5 py-1 rounded capitalize ${t === 'split' ? 'hidden xl:inline-block' : ''} ${tab === t ? 'bg-white/10 text-white' : 'text-white/50 hover:text-white'}`}
                        >
                          {t === 'split' ? 'Side by side' : t}
                        </button>
                      ))}
                    </div>
                  </div>
                  {/* Side by side: editor + live preview (xl+); below xl it behaves like Write. */}
                  <div className={tab === 'split' ? 'grid xl:grid-cols-2 gap-4' : ''}>
                  {tab !== 'preview' && (
                    <textarea
                      ref={contentRef}
                      className={`${input} h-[480px] xl:h-[620px] 2xl:h-[720px] resize-y font-mono text-[13px] leading-relaxed`}
                      value={form.content}
                      onChange={set('content')}
                      placeholder={'Write in Markdown:\n\n## A heading\n\nA paragraph with **bold**, *italic* and a [link](https://cry808.com).\n\n- a list item\n\n![Image description](https://example.com/photo.jpg)'}
                    />
                  )}
                  {tab !== 'write' && (
                    <div
                      className={`border border-white/10 rounded-lg p-5 bg-white/[0.02] ${
                        tab === 'split' ? 'hidden xl:block xl:h-[620px] 2xl:h-[720px] overflow-y-auto' : 'min-h-[480px] xl:min-h-[620px]'
                      }`}
                    >
                      {form.content.trim() ? (
                        <div className="blog-content" dangerouslySetInnerHTML={{ __html: preview }} />
                      ) : (
                        <p className="text-white/30 text-sm">Nothing to preview yet.</p>
                      )}
                    </div>
                  )}
                  </div>
                  <p className="mt-1 text-xs text-white/30">
                    Markdown: ## heading, **bold**, *italic*, [text](link), - list, &gt; quote, ![alt](image link).
                  </p>
                </div>
              </div>

              {/* Side column */}
              <aside className="space-y-5">
                <div className="border border-white/10 rounded-xl p-4 space-y-3 bg-white/[0.02]">
                  <p className="text-xs font-semibold uppercase tracking-wider text-amber-400">Category</p>
                  <Field label="Blog category" hint="Filters the post on /blog. Optional; uncategorised posts show under all articles only.">
                    <select className={`${input} cursor-pointer`} value={form.category} onChange={set('category')}>
                      <option value="" className="bg-[#111116]">No category</option>
                      {BLOG_CATEGORIES.map((c) => (
                        <option key={c.slug} value={c.slug} className="bg-[#111116]">
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>

                <div className="border border-white/10 rounded-xl p-4 space-y-4 bg-white/[0.02]">
                  <p className="text-xs font-semibold uppercase tracking-wider text-amber-400">Cover image</p>
                  <Field label="Image address" hint="Paste a direct image link (https://…jpg/png/webp).">
                    <input className={input} value={form.cover_image_url} onChange={set('cover_image_url')} placeholder="https://" />
                  </Field>
                  {form.cover_image_url && /^https?:\/\//i.test(form.cover_image_url) && (
                    <img src={form.cover_image_url} alt="" className="w-full aspect-[16/9] object-cover rounded-lg border border-white/10" />
                  )}
                  <Field label="Alt text" hint="Describe the image for Google and screen readers.">
                    <input className={input} value={form.cover_image_alt} onChange={set('cover_image_alt')} />
                  </Field>
                </div>

                <div className="border border-white/10 rounded-xl p-4 space-y-4 bg-white/[0.02]">
                  <p className="text-xs font-semibold uppercase tracking-wider text-purple-400">Author</p>
                  <Field label="Name">
                    <input className={input} value={form.author_name} onChange={set('author_name')} />
                  </Field>
                  <Field label="Author link" hint="Optional (their site or Instagram).">
                    <input className={input} value={form.author_url} onChange={set('author_url')} placeholder="https://" />
                  </Field>
                  <label className="flex items-start gap-2 text-sm text-white/70">
                    <input type="checkbox" className="mt-1 accent-amber-400" checked={form.is_guest_post} onChange={set('is_guest_post')} />
                    <span>Guest post <span className="block text-xs text-white/30">Shows a “Guest post” label.</span></span>
                  </label>
                  <label className="flex items-start gap-2 text-sm text-white/70">
                    <input type="checkbox" className="mt-1 accent-amber-400" checked={form.sponsored_links} onChange={set('sponsored_links')} />
                    <span>
                      Paid / sponsored links
                      <span className="block text-xs text-white/30">
                        Marks outside links rel="sponsored nofollow", as Google requires for paid placements.
                      </span>
                    </span>
                  </label>
                </div>

                <div className="border border-white/10 rounded-xl p-4 space-y-4 bg-white/[0.02]">
                  <p className="text-xs font-semibold uppercase tracking-wider text-amber-400">SEO</p>
                  <Field label="Tags" hint="Comma separated.">
                    <input className={input} value={form.tags} onChange={set('tags')} placeholder="genius, music promotion" />
                  </Field>
                  <Field label="Google title" hint="Optional; defaults to the post title." count={form.seo_title.length} max={60}>
                    <input className={input} value={form.seo_title} onChange={set('seo_title')} />
                  </Field>
                  <Field label="Google description" hint="Optional; defaults to the excerpt." count={form.seo_description.length} max={160}>
                    <textarea className={`${input} h-20 resize-y`} value={form.seo_description} onChange={set('seo_description')} />
                  </Field>
                  <Field label="Canonical link" hint="Only if this article was first published on another site.">
                    <input className={input} value={form.canonical_url} onChange={set('canonical_url')} placeholder="https://" />
                  </Field>
                  <div className="rounded-lg bg-white p-3 text-left">
                    <p className="text-[11px] text-[#202124] truncate">pluggpress.com › blog › {form.slug || slugify(form.title) || '…'}</p>
                    <p className="text-[15px] text-[#1a0dab] leading-snug line-clamp-2">{(form.seo_title || form.title || 'Post title') + ' — PluggPress'}</p>
                    <p className="text-[12px] text-[#4d5156] line-clamp-2">{description || 'Add an excerpt or a Google description.'}</p>
                  </div>
                </div>
              </aside>
            </div>
          )}
        </main>
      </div>
    </>
  )
}
