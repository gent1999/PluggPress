import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import Navbar from '../components/Navbar.jsx'
import Footer from '../components/Footer.jsx'
import { BLOG_CATEGORIES, categoryLabel, formatDate, listAllPosts, SITE_URL } from '../lib/blog.js'

// SEO metadata is unchanged from the previous blog page (title, description, canonical).
const TITLE = 'Blog — PluggPress'
const DESCRIPTION =
  'Music promotion tips, Genius and playlist guides, and guest posts from the PluggPress network — Cry808, ArtistHeat and 2K Overalls.'
const INTRO = 'Artist features, music promotion and guides for independent artists.'

// Yellow outline icons for the four categories (24px grid, stroke only).
const ICONS = {
  'artist-features': (
    <>
      <rect x="9" y="2.5" width="6" height="11" rx="3" />
      <path d="M5.5 10.5a6.5 6.5 0 0 0 13 0M12 17v4.5M8.5 21.5h7" />
    </>
  ),
  'music-promotion': (
    <>
      <path d="M3.5 10v4a1 1 0 0 0 1 1H7l7 4.5v-15L7 9H4.5a1 1 0 0 0-1 1Z" />
      <path d="M17.5 9a4 4 0 0 1 0 6M7 15l1.5 5.5" />
    </>
  ),
  'genius-lyrics': (
    <>
      <path d="M6 3.5h9l3.5 3.5v13.5H6Z" />
      <path d="M14.5 3.5V7.5h4M9 11.5h6.5M9 14.5h6.5M9 17.5h4" />
    </>
  ),
  'artist-guides': (
    <>
      <path d="M12 6.5C10 5 7 4.5 3.5 5v13.5c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5Z" />
      <path d="M12 6.5V20" />
    </>
  ),
}

function Icon({ children, className = 'w-6 h-6' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      {children}
    </svg>
  )
}

const Chevron = ({ className }) => (
  <Icon className={className}>
    <path d="m9 5 7 7-7 7" />
  </Icon>
)

function PostRow({ post }) {
  const label = categoryLabel(post.category)
  return (
    <li>
      <Link
        to={`/blog/${post.slug}`}
        className="group grid grid-cols-[96px_1fr_auto] sm:grid-cols-[200px_1fr_auto] items-center gap-3 sm:gap-6 py-4 sm:py-5"
      >
        <div className="aspect-[4/3] sm:aspect-[16/10] rounded-lg sm:rounded-xl overflow-hidden bg-white/[0.04] border border-white/10">
          {post.cover_image_url ? (
            <img
              src={post.cover_image_url}
              alt={post.cover_image_alt || post.title}
              loading="lazy"
              className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-amber-400/20 via-amber-400/5 to-transparent" />
          )}
        </div>
        <div className="min-w-0">
          {(label || post.is_guest_post) && (
            <p className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-amber-400/90 truncate">
              {label}
              {label && post.is_guest_post ? ' · ' : ''}
              {post.is_guest_post && <span className="text-white/40">Guest post</span>}
            </p>
          )}
          <h2 className="mt-0.5 text-[15px] sm:text-lg font-bold leading-snug line-clamp-2 group-hover:text-amber-400 transition-colors">
            {post.title}
          </h2>
          {post.excerpt && (
            <p className="mt-1 text-xs sm:text-sm text-white/50 leading-relaxed line-clamp-1 sm:line-clamp-2">
              {post.excerpt}
            </p>
          )}
          <p className="mt-1 text-[11px] text-white/35 sm:hidden">{formatDate(post.published_at)}</p>
        </div>
        <div className="flex items-center gap-3 text-white/35 group-hover:text-amber-400 transition-colors">
          <span className="hidden sm:block text-sm whitespace-nowrap text-white/40">{formatDate(post.published_at)}</span>
          <Chevron className="w-4 h-4 sm:w-5 sm:h-5" />
        </div>
      </Link>
    </li>
  )
}

export default function Blog() {
  const [params] = useSearchParams()
  const page = Math.max(parseInt(params.get('page'), 10) || 1, 1)
  const [state, setState] = useState({ loading: true, error: '', posts: [] })
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [sort, setSort] = useState('newest')

  useEffect(() => {
    let cancelled = false
    listAllPosts()
      .then((posts) => !cancelled && setState({ loading: false, error: '', posts }))
      .catch(() => !cancelled && setState({ loading: false, error: 'Could not load posts right now.', posts: [] }))
    return () => {
      cancelled = true
    }
  }, [])

  const visible = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean)
    const list = state.posts.filter((p) => {
      if (category && p.category !== category) return false
      if (!words.length) return true
      const hay = [p.title, p.excerpt, ...(p.tags || [])].join(' ').toLowerCase()
      return words.every((w) => hay.includes(w))
    })
    const time = (p) => new Date(p.published_at).getTime() || 0
    return list.sort((a, b) => (sort === 'oldest' ? time(a) - time(b) || a.id - b.id : time(b) - time(a) || b.id - a.id))
  }, [state.posts, query, category, sort])

  const clearAll = () => {
    setCategory('')
    setQuery('')
  }

  // /blog?page=N is still served by the server renderer for crawlers; keep its canonical.
  const canonical = page > 1 ? `${SITE_URL}/blog?page=${page}` : `${SITE_URL}/blog`

  return (
    <>
      <Helmet>
        <title>{page > 1 ? `${TITLE} (page ${page})` : TITLE}</title>
        <meta name="description" content={DESCRIPTION} />
        <link rel="canonical" href={canonical} />
        <meta property="og:type" content="website" />
        <meta property="og:url" content={canonical} />
        <meta property="og:title" content={TITLE} />
        <meta property="og:description" content={DESCRIPTION} />
      </Helmet>

      <div className="min-h-screen bg-[#08080b] text-white flex flex-col">
        <Navbar />

        <main className="flex-1">
          <section className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-8 pb-14 sm:pt-12">
            {/* Header */}
            <header className="text-center max-w-2xl mx-auto">
              <h1 className="text-3xl sm:text-[2.6rem] font-extrabold tracking-tight leading-tight">
                The <span className="text-amber-400">PluggPress</span> Blog
              </h1>
              <p className="mt-2 sm:mt-3 text-white/55 text-sm sm:text-base">{INTRO}</p>
              <div className="relative mt-5 sm:mt-6">
                <Icon className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-amber-400/80 pointer-events-none">
                  <circle cx="11" cy="11" r="6.5" />
                  <path d="m16 16 4.5 4.5" />
                </Icon>
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search articles"
                  aria-label="Search articles"
                  maxLength={100}
                  className="w-full rounded-full bg-white/[0.03] border border-amber-400/50 focus:border-amber-400 pl-10 pr-4 py-2.5 sm:py-3 text-sm text-white placeholder-white/35 outline-none transition-colors"
                />
              </div>
            </header>

            {/* Categories */}
            <nav aria-label="Blog categories" className="mt-7 sm:mt-10 grid grid-cols-4 gap-2 sm:gap-4">
              {BLOG_CATEGORIES.map((c) => {
                const active = category === c.slug
                return (
                  <button
                    key={c.slug}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setCategory(active ? '' : c.slug)}
                    className={`flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-3 rounded-xl border px-1.5 py-3 sm:px-4 sm:py-4 text-center transition-colors ${
                      active
                        ? 'border-amber-400 bg-amber-400/10 text-white'
                        : 'border-white/10 bg-white/[0.02] text-white/75 hover:border-amber-400/50 hover:text-white'
                    }`}
                  >
                    <span className="text-amber-400 shrink-0">
                      <Icon className="w-6 h-6 sm:w-7 sm:h-7">{ICONS[c.slug]}</Icon>
                    </span>
                    <span className="text-[11px] leading-tight sm:text-sm font-semibold">{c.label}</span>
                  </button>
                )
              })}
            </nav>

            {/* Toolbar */}
            <div className="mt-6 sm:mt-8 flex items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-white/45 min-w-0">
                {state.loading ? null : (
                  <span>
                    {visible.length} {visible.length === 1 ? 'article' : 'articles'}
                  </span>
                )}
                {category && (
                  <button
                    type="button"
                    onClick={() => setCategory('')}
                    className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 text-amber-400 px-2.5 py-0.5 hover:bg-amber-400/10"
                    aria-label={`Clear category ${categoryLabel(category)}`}
                  >
                    {categoryLabel(category)}
                    <span aria-hidden="true">×</span>
                  </button>
                )}
              </div>
              <label className="flex items-center gap-2 text-xs sm:text-sm text-white/45 shrink-0">
                <span className="hidden sm:inline">Sort by</span>
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                  aria-label="Sort articles"
                  className="bg-[#111116] border border-white/15 hover:border-amber-400/50 focus:border-amber-400 rounded-lg px-2.5 py-1.5 text-white outline-none cursor-pointer"
                >
                  <option value="newest">Newest</option>
                  <option value="oldest">Oldest</option>
                </select>
              </label>
            </div>

            {/* Listings */}
            {state.loading ? (
              <p className="py-10 text-white/40 text-sm">Loading…</p>
            ) : state.error ? (
              <p className="py-10 text-white/40 text-sm">{state.error}</p>
            ) : state.posts.length === 0 ? (
              <p className="py-10 text-center text-white/40 text-sm">No posts yet. Check back soon.</p>
            ) : visible.length === 0 ? (
              <div className="py-10 text-center">
                <p className="text-white/45 text-sm">No articles match {query.trim() ? `“${query.trim()}”` : 'this category'} yet.</p>
                <button type="button" onClick={clearAll} className="mt-3 text-sm font-semibold text-amber-400 hover:text-amber-300">
                  Clear filters
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-white/[0.08] border-b border-white/[0.08]">
                {visible.map((post) => (
                  <PostRow key={post.id} post={post} />
                ))}
              </ul>
            )}

            {/* Bottom CTA */}
            <div className="mt-10 sm:mt-14 flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-6 rounded-2xl border border-amber-400/30 px-5 py-5 sm:px-8 sm:py-6 text-center sm:text-left">
              <p className="text-base sm:text-lg font-bold">Need help promoting your music?</p>
              <Link
                to="/"
                className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/60 px-5 py-2 text-sm font-semibold text-amber-400 hover:bg-amber-400 hover:text-black transition-colors"
              >
                Explore services <span aria-hidden="true">→</span>
              </Link>
            </div>
          </section>
        </main>

        <Footer />
      </div>
    </>
  )
}
