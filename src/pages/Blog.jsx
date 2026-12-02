import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import Navbar from '../components/Navbar.jsx'
import Footer from '../components/Footer.jsx'
import { blogApi, formatDate, SITE_URL } from '../lib/blog.js'

const TITLE = 'Blog — PluggPress'
const DESCRIPTION =
  'Music promotion tips, Genius and playlist guides, and guest posts from the PluggPress network — Cry808, ArtistHeat and 2K Overalls.'

function PostCard({ post }) {
  return (
    <Link
      to={`/blog/${post.slug}`}
      className="group flex flex-col border border-white/10 hover:border-amber-400/40 rounded-2xl overflow-hidden bg-white/[0.02] transition-colors"
    >
      <div className="aspect-[16/9] bg-white/[0.04] overflow-hidden">
        {post.cover_image_url ? (
          <img
            src={post.cover_image_url}
            alt={post.cover_image_alt || post.title}
            loading="lazy"
            className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-amber-400/20 via-purple-500/10 to-transparent" />
        )}
      </div>
      <div className="flex-1 flex flex-col p-5">
        <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-white/40">
          <span>{formatDate(post.published_at)}</span>
          {post.is_guest_post && <span className="text-purple-400">· Guest post</span>}
        </div>
        <h2 className="mt-2 text-lg font-bold leading-snug group-hover:text-amber-400 transition-colors">{post.title}</h2>
        {post.excerpt && <p className="mt-2 text-sm text-white/50 leading-relaxed line-clamp-3">{post.excerpt}</p>}
        <p className="mt-auto pt-4 text-xs text-white/30">By {post.author_name}</p>
      </div>
    </Link>
  )
}

export default function Blog() {
  const [params, setParams] = useSearchParams()
  const page = Math.max(parseInt(params.get('page'), 10) || 1, 1)
  const [state, setState] = useState({ loading: true, error: '', posts: [], total: 0, pageSize: 12 })

  useEffect(() => {
    let cancelled = false
    setState((s) => ({ ...s, loading: true, error: '' }))
    blogApi
      .list(page)
      .then((data) => !cancelled && setState({ loading: false, error: '', posts: data.posts, total: data.total, pageSize: data.pageSize }))
      .catch(() => !cancelled && setState((s) => ({ ...s, loading: false, error: 'Could not load posts right now.' })))
    return () => {
      cancelled = true
    }
  }, [page])

  const pages = Math.max(1, Math.ceil(state.total / state.pageSize))
  const canonical = page > 1 ? `${SITE_URL}/blog?page=${page}` : `${SITE_URL}/blog`
  const go = (p) => {
    setParams(p > 1 ? { page: String(p) } : {})
    window.scrollTo({ top: 0 })
  }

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
          <section className="max-w-6xl mx-auto px-6 pt-10 pb-16 sm:pt-14">
            <div className="max-w-2xl mb-10">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400 mb-3">Blog</p>
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight">The PluggPress Blog</h1>
              <p className="mt-3 text-white/50 text-sm sm:text-base leading-relaxed">{DESCRIPTION}</p>
            </div>

            {state.loading ? (
              <p className="text-white/40 text-sm">Loading…</p>
            ) : state.error ? (
              <p className="text-white/40 text-sm">{state.error}</p>
            ) : state.posts.length === 0 ? (
              <div className="border border-white/10 rounded-2xl p-10 text-center">
                <p className="text-white/40 text-sm">No posts yet — check back soon.</p>
              </div>
            ) : (
              <>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {state.posts.map((post) => (
                    <PostCard key={post.id} post={post} />
                  ))}
                </div>
                {pages > 1 && (
                  <nav className="mt-10 flex items-center justify-center gap-3 text-sm" aria-label="Blog pages">
                    <button
                      onClick={() => go(page - 1)}
                      disabled={page <= 1}
                      className="px-4 py-2 border border-white/10 rounded-lg hover:border-amber-400/40 disabled:opacity-30 disabled:hover:border-white/10"
                    >
                      Newer
                    </button>
                    <span className="text-white/40">
                      Page {page} of {pages}
                    </span>
                    <button
                      onClick={() => go(page + 1)}
                      disabled={page >= pages}
                      className="px-4 py-2 border border-white/10 rounded-lg hover:border-amber-400/40 disabled:opacity-30 disabled:hover:border-white/10"
                    >
                      Older
                    </button>
                  </nav>
                )}
              </>
            )}
          </section>
        </main>

        <Footer />
      </div>
    </>
  )
}
