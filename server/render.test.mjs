// node --test server/   (after `npm run build`, which produces dist/index.html)
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { fileURLToPath } from 'node:url'

const POST = {
  id: 1, slug: 'how-to-get-on-genius', title: 'How to Get on "Genius" <fast>', excerpt: 'Step by step & free.',
  content: '## Step 1\n\nRead [the guide](https://genius.com/x) and [home](/about).\n\n<script>alert(1)</script>\n\n[bad](javascript:alert(1))\n\n![cover](https://img.example/a.jpg)',
  cover_image_url: 'https://img.example/cover.jpg', cover_image_alt: 'Cover', author_name: 'Guest Writer', author_url: null,
  is_guest_post: true, sponsored_links: true, tags: ['genius'], seo_title: null, seo_description: null, canonical_url: null,
  status: 'published', published_at: '2026-12-01T15:00:00.000Z', updated_at: '2026-12-02T10:00:00.000Z',
}
let api, handle
before(async () => {
  api = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x')
    const send = (status, body) => res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body))
    if (url.pathname === '/api/blog') return send(200, { posts: [POST], total: 1, page: 1, pageSize: 12 })
    if (url.pathname === '/api/blog/sitemap') return send(200, { posts: [{ slug: POST.slug, published_at: POST.published_at, updated_at: POST.updated_at }] })
    if (url.pathname === `/api/blog/${POST.slug}`) return send(200, { post: POST })
    if (url.pathname === '/api/blog/boom') return send(500, {})
    return send(404, { message: 'Post not found' })
  })
  await new Promise((r) => api.listen(0, '127.0.0.1', r))
  process.env.API_URL = `http://127.0.0.1:${api.address().port}`
  process.env.INDEX_HTML = fileURLToPath(new URL('../dist/index.html', import.meta.url))
  process.env.RENDER_NO_LISTEN = '1'
  process.env.CACHE_MS = '0'
  ;({ handle } = await import('./render.mjs'))
})
after(() => api.close())

test('post: real title/description/canonical/og, JSON-LD, article in #root', async () => {
  const { status, html } = await handle(`/blog/${POST.slug}`, '')
  assert.equal(status, 200)
  assert.match(html, /<title>How to Get on &quot;Genius&quot; &lt;fast&gt; — PluggPress<\/title>/)
  assert.match(html, /<link rel="canonical" href="https:\/\/pluggpress.com\/blog\/how-to-get-on-genius" \/>/)
  assert.match(html, /<meta property="og:type" content="article" \/>/)
  assert.match(html, /<meta property="og:image" content="https:\/\/img.example\/cover.jpg" \/>/)
  assert.match(html, /<meta name="description" content="Step by step &amp; free." \/>/)
  assert.equal((html.match(/rel="canonical"/g) || []).length, 1, 'exactly one canonical')
  assert.match(html, /"@type":"BlogPosting"/)
  assert.match(html, /<div id="root"><main><article>.*<h2>Step 1<\/h2>/s)
  assert.ok(!html.includes('pluggpress.com/"'), 'home canonical/og:url gone')
})
test('post body: no script, no javascript: links, sponsored external links, internal links plain', async () => {
  const { html } = await handle(`/blog/${POST.slug}`, '')
  const body = html.slice(html.indexOf('<div id="root">'))
  assert.ok(!/<script>alert/.test(body), 'raw <script> escaped')
  assert.ok(!body.includes('javascript:'), 'javascript: link dropped')
  assert.match(body, /<a href="https:\/\/genius.com\/x" target="_blank" rel="sponsored nofollow noopener noreferrer">the guide<\/a>/)
  assert.match(body, /<a href="\/about">home<\/a>/)
  assert.match(body, /<img src="https:\/\/img.example\/a.jpg" alt="cover" loading="lazy">/)
})
test('unknown / invalid slug -> 404 with noindex; API error -> throws (nginx falls back)', async () => {
  for (const p of ['/blog/nope', '/blog/..%2F..%2Fetc', '/blog/UPPER%20case']) {
    const { status, html } = await handle(p, '')
    assert.equal(status, 404, p)
    assert.match(html, /<meta name="robots" content="noindex" \/>/)
  }
  await assert.rejects(handle('/blog/boom', ''))
})
test('blog index lists posts with links; page 2 beyond the end is noindex', async () => {
  const { status, html } = await handle('/blog', '')
  assert.equal(status, 200)
  assert.match(html, /<title>Blog — PluggPress<\/title>/)
  assert.match(html, /<a href="\/blog\/how-to-get-on-genius">How to Get on &quot;Genius&quot; &lt;fast&gt;<\/a>/)
  assert.match((await handle('/blog', '?page=2')).html, /noindex/)
})
test('sitemap.xml: static pages + posts with lastmod', async () => {
  const { status, html, type } = await handle('/sitemap.xml', '')
  assert.equal(status, 200)
  assert.match(type, /xml/)
  assert.match(html, /<loc>https:\/\/pluggpress.com\/<\/loc>/)
  assert.match(html, /<loc>https:\/\/pluggpress.com\/blog\/how-to-get-on-genius<\/loc><lastmod>2026-12-02<\/lastmod>/)
  assert.ok(!html.includes('/admin'))
})
