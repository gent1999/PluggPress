// PluggPress blog renderer (Dell: container "pluggpress-render", behind pluggpress-site's nginx).
//
// The site is a client-side React app, so without this every /blog URL would be served the
// home page's <title>, description, canonical and share image until JavaScript runs. For
// /blog, /blog/<slug> and /sitemap.xml, nginx asks this server instead. It fills the built
// index.html with the post's real metadata + JSON-LD and a plain-HTML copy of the article
// inside #root (React replaces it on load), and returns a real 404 for unknown posts.
// No dependencies besides `marked`; nothing here is written to disk.
//
//   API_URL   ServerPress (default https://api.pluggpress.com)
//   SITE_URL  public origin (default https://pluggpress.com)
//   INDEX_HTML built index.html (default ./index.html)   PORT (default 3000)

import http from 'node:http'
import { readFileSync } from 'node:fs'
import { Marked } from 'marked'

const API_URL = (process.env.API_URL || 'https://api.pluggpress.com').replace(/\/+$/, '')
const SITE_URL = (process.env.SITE_URL || 'https://pluggpress.com').replace(/\/+$/, '')
const PORT = Number(process.env.PORT || 3000)
const TEMPLATE = readFileSync(process.env.INDEX_HTML || new URL('./index.html', import.meta.url), 'utf8')
const CACHE_MS = Number(process.env.CACHE_MS || 60_000)
const PAGE_SIZE = 12

const BLOG_TITLE = 'Blog — PluggPress'
const BLOG_DESCRIPTION =
  'Music promotion tips, Genius and playlist guides, and guest posts from the PluggPress network — Cry808, ArtistHeat and 2K Overalls.'
// The public pages of the app (src/App.jsx), for sitemap.xml.
const STATIC_PAGES = ['/', '/about', '/contact', '/submit-cry808', '/submit-artistheat', '/submit-2koveralls', '/submit-triple-press', '/submit-double-feature', '/submit-genius', '/blog']

export const escapeHtml = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

const safeUrl = (href) => {
  try {
    const u = new URL(href, SITE_URL)
    return ['http:', 'https:', 'mailto:'].includes(u.protocol) ? href : null
  } catch {
    return null
  }
}

// Server-side Markdown: raw HTML in the post is shown as text and only http(s)/mailto links
// survive, so nothing in a post can run script before React's sanitized render takes over.
function markdownRenderer(sponsored) {
  const md = new Marked({ gfm: true })
  md.use({
    renderer: {
      html: (token) => escapeHtml(token.text),
      link(token) {
        const href = safeUrl(token.href)
        const text = this.parser.parseInline(token.tokens)
        if (!href) return text
        let external = false
        try { external = !/^(www\.)?pluggpress\.com$/i.test(new URL(href, SITE_URL).hostname) } catch { /* relative */ }
        const rel = external ? ` target="_blank" rel="${sponsored ? 'sponsored nofollow noopener noreferrer' : 'noopener noreferrer'}"` : ''
        return `<a href="${escapeHtml(href)}"${rel}>${text}</a>`
      },
      image(token) {
        const src = safeUrl(token.href)
        return src ? `<img src="${escapeHtml(src)}" alt="${escapeHtml(token.text)}" loading="lazy">` : ''
      },
    },
  })
  return md
}

export function renderMarkdown(markdown, { sponsored = false } = {}) {
  return markdownRenderer(sponsored).parse(String(markdown || ''))
}

// Replaces the home page's head tags with the page's own; anything not given is removed
// (e.g. og:image on a post without a cover falls back to the site banner instead).
export function renderPage({ title, description, canonical, ogType = 'website', image, extraHead = '', body = '', noindex = false }) {
  const img = image || `${SITE_URL}/pluggpress_banner.png`
  const set = (html, re, value) => {
    if (!re.test(html)) throw new Error(`index.html template changed: ${re}`)
    return html.replace(re, value)
  }
  let html = TEMPLATE
  html = set(html, /<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(title)}</title>`)
  html = set(html, /<meta name="title" content="[^"]*"\s*\/?>/, `<meta name="title" content="${escapeHtml(title)}" />`)
  html = set(html, /<meta name="description" content="[^"]*"\s*\/?>/, `<meta name="description" content="${escapeHtml(description)}" />`)
  html = set(html, /<link rel="canonical" href="[^"]*"\s*\/?>/, `<link rel="canonical" href="${escapeHtml(canonical)}" />`)
  for (const [prop, value] of [
    ['og:type', ogType], ['og:url', canonical], ['og:title', title], ['og:description', description], ['og:image', img],
    ['twitter:url', canonical], ['twitter:title', title], ['twitter:description', description], ['twitter:image', img],
  ]) {
    html = set(html, new RegExp(`<meta property="${prop}" content="[^"]*"\\s*/?>`), `<meta property="${prop}" content="${escapeHtml(value)}" />`)
  }
  const head = (noindex ? '<meta name="robots" content="noindex" />\n' : '') + extraHead
  if (head) html = set(html, /<\/head>/, `${head}\n  </head>`)
  return set(html, /<div id="root"><\/div>/, `<div id="root">${body}</div>`)
}

// ── API with a small in-memory cache ─────────────────────────────────────────
const cache = new Map()
async function api(path) {
  const hit = cache.get(path)
  if (hit && hit.expires > Date.now()) return hit.value
  const res = await fetch(API_URL + path, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(8000) })
  if (res.status !== 200 && res.status !== 404) throw new Error(`API ${path} -> ${res.status}`)
  const value = { status: res.status, data: await res.json().catch(() => ({})) }
  if (cache.size > 500) cache.clear()
  cache.set(path, { value, expires: Date.now() + CACHE_MS })
  return value
}

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'America/New_York' }) : '')

async function blogIndex(page) {
  const { data } = await api(`/api/blog?page=${page}&limit=${PAGE_SIZE}`)
  const posts = data.posts || []
  const pages = Math.max(1, Math.ceil((data.total || 0) / PAGE_SIZE))
  const canonical = page > 1 ? `${SITE_URL}/blog?page=${page}` : `${SITE_URL}/blog`
  const items = posts
    .map((p) => `<li><a href="/blog/${escapeHtml(p.slug)}">${escapeHtml(p.title)}</a>${p.excerpt ? ` — ${escapeHtml(p.excerpt)}` : ''}</li>`)
    .join('')
  const nav = [
    page > 1 ? `<a href="/blog${page > 2 ? `?page=${page - 1}` : ''}">Newer posts</a>` : '',
    page < pages ? `<a href="/blog?page=${page + 1}">Older posts</a>` : '',
  ].join(' ')
  return {
    status: 200,
    html: renderPage({
      title: page > 1 ? `${BLOG_TITLE} (page ${page})` : BLOG_TITLE,
      description: BLOG_DESCRIPTION,
      canonical,
      noindex: page > pages,
      body: `<main><h1>The PluggPress Blog</h1><p>${escapeHtml(BLOG_DESCRIPTION)}</p><ul>${items}</ul>${nav}</main>`,
    }),
  }
}

async function blogPost(slug) {
  const { status, data } = await api(`/api/blog/${slug}`)
  if (status === 404 || !data.post) {
    return {
      status: 404,
      html: renderPage({
        title: 'Post not found — PluggPress',
        description: BLOG_DESCRIPTION,
        canonical: `${SITE_URL}/blog`,
        noindex: true,
        body: '<main><h1>Post not found</h1><p><a href="/blog">Back to the blog</a></p></main>',
      }),
    }
  }
  const p = data.post
  const title = p.seo_title || p.title
  const description = p.seo_description || p.excerpt || BLOG_DESCRIPTION
  const url = `${SITE_URL}/blog/${p.slug}`
  const canonical = p.canonical_url || url
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: p.title,
    description,
    ...(p.cover_image_url ? { image: [p.cover_image_url] } : {}),
    datePublished: p.published_at,
    dateModified: p.updated_at || p.published_at,
    author: { '@type': p.author_name === 'PluggPress' ? 'Organization' : 'Person', name: p.author_name, ...(p.author_url ? { url: p.author_url } : {}) },
    publisher: { '@type': 'Organization', name: 'PluggPress', logo: { '@type': 'ImageObject', url: `${SITE_URL}/favicon-512.png` } },
    mainEntityOfPage: { '@type': 'WebPage', '@id': canonical },
    ...(p.tags?.length ? { keywords: p.tags.join(', ') } : {}),
  }
  // "</script" can't appear inside JSON-LD: escape "<" in the JSON.
  const ld = JSON.stringify(jsonLd).replace(/</g, '\\u003c')
  const extraHead = [
    `<meta property="article:published_time" content="${escapeHtml(p.published_at)}" />`,
    p.updated_at ? `<meta property="article:modified_time" content="${escapeHtml(p.updated_at)}" />` : '',
    `<script type="application/ld+json">${ld}</script>`,
  ].filter(Boolean).join('\n    ')
  const cover = p.cover_image_url ? `<img src="${escapeHtml(p.cover_image_url)}" alt="${escapeHtml(p.cover_image_alt || p.title)}">` : ''
  const body =
    `<main><article><p><a href="/blog">Blog</a></p><h1>${escapeHtml(p.title)}</h1>` +
    `<p>By ${escapeHtml(p.author_name)} · <time datetime="${escapeHtml(p.published_at)}">${escapeHtml(fmtDate(p.published_at))}</time></p>` +
    `${cover}${renderMarkdown(p.content, { sponsored: p.sponsored_links })}</article></main>`
  return {
    status: 200,
    html: renderPage({ title: `${title} — PluggPress`, description, canonical, ogType: 'article', image: p.cover_image_url, extraHead, body }),
  }
}

async function sitemap() {
  const { data } = await api('/api/blog/sitemap')
  const day = (d) => new Date(d).toISOString().slice(0, 10)
  const latest = (data.posts || []).reduce((m, p) => (!m || p.updated_at > m ? p.updated_at : m), null)
  const urls = [
    ...STATIC_PAGES.map((path) => ({ loc: SITE_URL + (path === '/' ? '/' : path), lastmod: path === '/blog' && latest ? day(latest) : null })),
    ...(data.posts || []).map((p) => ({ loc: `${SITE_URL}/blog/${p.slug}`, lastmod: day(p.updated_at || p.published_at) })),
  ]
  const xml =
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.map((u) => `  <url><loc>${escapeHtml(u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}</url>`).join('\n') +
    '\n</urlset>\n'
  return { status: 200, html: xml, type: 'application/xml; charset=utf-8' }
}

export async function handle(pathname, search) {
  if (pathname === '/healthz') return { status: 200, html: 'ok\n', type: 'text/plain' }
  if (pathname === '/sitemap.xml') return sitemap()
  if (pathname === '/blog' || pathname === '/blog/') {
    const page = Math.max(parseInt(new URLSearchParams(search).get('page'), 10) || 1, 1)
    return blogIndex(page)
  }
  const m = pathname.match(/^\/blog\/([^/]+)\/?$/)
  if (m) {
    const slug = decodeURIComponent(m[1]).toLowerCase()
    if (/^[a-z0-9-]{1,200}$/.test(slug)) return blogPost(slug)
    return blogPost('-') // invalid slug -> the same 404 page
  }
  return { status: 404, html: 'not found\n', type: 'text/plain' }
}

// RENDER_NO_LISTEN=1: import for tests without starting the server.
if (process.env.RENDER_NO_LISTEN !== '1') {
  http
    .createServer(async (req, res) => {
      const url = new URL(req.url, 'http://x')
      try {
        if (req.method !== 'GET' && req.method !== 'HEAD') {
          res.writeHead(405, { Allow: 'GET, HEAD' }).end()
          return
        }
        const out = await handle(url.pathname, url.search)
        res.writeHead(out.status, {
          'Content-Type': out.type || 'text/html; charset=utf-8',
          'Cache-Control': 'no-cache',
        })
        res.end(req.method === 'HEAD' ? undefined : out.html)
      } catch (err) {
        // API down: let nginx fall back to the plain app shell (the browser still renders the post).
        console.error(`${url.pathname}: ${err.message}`)
        res.writeHead(502, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' }).end('upstream error\n')
      }
    })
    .listen(PORT, () => console.log(`pluggpress-render listening on :${PORT} (API ${API_URL})`))
}
