import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import Navbar from '../components/Navbar.jsx'
import Footer from '../components/Footer.jsx'
import { blogApi, formatDate, readingMinutes, renderMarkdown, SITE_URL } from '../lib/blog.js'

export default function BlogPost() {
  const { slug } = useParams()
  const [state, setState] = useState({ loading: true, post: null, notFound: false, error: '' })

  useEffect(() => {
    let cancelled = false
    setState({ loading: true, post: null, notFound: false, error: '' })
    blogApi
      .get(slug)
      .then((data) => !cancelled && setState({ loading: false, post: data.post, notFound: false, error: '' }))
      .catch((err) => {
        if (cancelled) return
        if (err.status === 404) setState({ loading: false, post: null, notFound: true, error: '' })
        else setState({ loading: false, post: null, notFound: false, error: 'Could not load this post right now.' })
      })
    return () => {
      cancelled = true
    }
  }, [slug])

  const post = state.post
  const html = useMemo(() => (post ? renderMarkdown(post.content, { sponsored: post.sponsored_links }) : ''), [post])

  return (
    <>
      {post ? <PostMeta post={post} /> : state.notFound ? <NotFoundMeta /> : null}

      <div className="min-h-screen bg-[#08080b] text-white flex flex-col">
        <Navbar />

        <main className="flex-1">
          {state.loading ? (
            <p className="max-w-3xl mx-auto px-6 py-16 text-white/40 text-sm">Loading…</p>
          ) : !post ? (
            <section className="max-w-3xl mx-auto px-6 py-16 text-center">
              <h1 className="text-2xl font-bold">{state.notFound ? 'Post not found' : 'Something went wrong'}</h1>
              <p className="mt-2 text-white/50 text-sm">
                {state.notFound ? 'This post may have been moved or unpublished.' : state.error}
              </p>
              <Link to="/blog" className="inline-block mt-6 text-amber-400 hover:text-amber-300 text-sm font-semibold">
                ← Back to the blog
              </Link>
            </section>
          ) : (
            <article className="max-w-3xl mx-auto px-6 pt-8 pb-16 sm:pt-12">
              <Link to="/blog" className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400 hover:text-amber-300">
                ← Blog
              </Link>
              <h1 className="mt-4 text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight">{post.title}</h1>
              <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-white/40">
                <span>
                  By{' '}
                  {post.author_url ? (
                    <a
                      href={post.author_url}
                      target="_blank"
                      rel={post.sponsored_links ? 'sponsored nofollow noopener noreferrer' : 'noopener noreferrer'}
                      className="text-white/70 hover:text-amber-400"
                    >
                      {post.author_name}
                    </a>
                  ) : (
                    <span className="text-white/70">{post.author_name}</span>
                  )}
                </span>
                <span aria-hidden="true">·</span>
                <time dateTime={post.published_at}>{formatDate(post.published_at)}</time>
                <span aria-hidden="true">·</span>
                <span>{readingMinutes(post.content)} min read</span>
                {post.is_guest_post && (
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-purple-400 border border-purple-400/30 rounded-full px-2 py-0.5">
                    Guest post
                  </span>
                )}
              </div>

              {post.cover_image_url && (
                <img
                  src={post.cover_image_url}
                  alt={post.cover_image_alt || post.title}
                  className="mt-8 w-full rounded-2xl border border-white/10 object-cover max-h-[460px]"
                />
              )}

              <div className="blog-content mt-8" dangerouslySetInnerHTML={{ __html: html }} />

              {post.tags?.length > 0 && (
                <div className="mt-10 pt-6 border-t border-white/10 flex flex-wrap gap-2">
                  {post.tags.map((tag) => (
                    <span key={tag} className="text-xs text-white/50 border border-white/10 rounded-full px-3 py-1">
                      #{tag}
                    </span>
                  ))}
                </div>
              )}

              <div className="mt-12 border border-white/10 rounded-2xl p-6 bg-white/[0.02] text-center">
                <p className="font-semibold">Want your music or brand featured?</p>
                <p className="mt-1 text-sm text-white/50">Guest posts and features across the PluggPress network.</p>
                <Link
                  to="/contact"
                  className="inline-block mt-4 px-5 py-2.5 bg-amber-400 hover:bg-amber-300 text-black rounded-lg text-sm font-bold transition-colors"
                >
                  Get in touch
                </Link>
              </div>
            </article>
          )}
        </main>

        <Footer />
      </div>
    </>
  )
}

function PostMeta({ post }) {
  const title = post.seo_title || post.title
  const description = post.seo_description || post.excerpt || ''
  const url = `${SITE_URL}/blog/${post.slug}`
  const canonical = post.canonical_url || url
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description,
    ...(post.cover_image_url ? { image: [post.cover_image_url] } : {}),
    datePublished: post.published_at,
    dateModified: post.updated_at || post.published_at,
    author: { '@type': post.author_name === 'PluggPress' ? 'Organization' : 'Person', name: post.author_name, ...(post.author_url ? { url: post.author_url } : {}) },
    publisher: { '@type': 'Organization', name: 'PluggPress', logo: { '@type': 'ImageObject', url: `${SITE_URL}/favicon-512.png` } },
    mainEntityOfPage: { '@type': 'WebPage', '@id': canonical },
    ...(post.tags?.length ? { keywords: post.tags.join(', ') } : {}),
  }
  return (
    <Helmet>
      <title>{`${title} — PluggPress`}</title>
      {description && <meta name="description" content={description} />}
      <link rel="canonical" href={canonical} />
      <meta property="og:type" content="article" />
      <meta property="og:url" content={url} />
      <meta property="og:title" content={title} />
      {description && <meta property="og:description" content={description} />}
      {post.cover_image_url && <meta property="og:image" content={post.cover_image_url} />}
      <meta property="article:published_time" content={post.published_at} />
      <meta property="twitter:card" content="summary_large_image" />
      <meta property="twitter:title" content={title} />
      {description && <meta property="twitter:description" content={description} />}
      {post.cover_image_url && <meta property="twitter:image" content={post.cover_image_url} />}
      <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>
    </Helmet>
  )
}

function NotFoundMeta() {
  return (
    <Helmet>
      <title>Post not found — PluggPress</title>
      <meta name="robots" content="noindex" />
    </Helmet>
  )
}
