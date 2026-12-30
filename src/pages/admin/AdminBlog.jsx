import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import AdminHeader, { ADMIN_CONTAINER } from './AdminHeader.jsx'
import { adminEmail, adminToken, useAdminLogout } from './adminAuth.js'
import { blogApi, categoryLabel, formatDate } from '../../lib/blog.js'

export default function AdminBlog() {
  const navigate = useNavigate()
  const logout = useAdminLogout()
  const [posts, setPosts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const token = adminToken()
    if (!token) {
      navigate('/admin/login')
      return
    }
    blogApi
      .adminList(token)
      .then((data) => setPosts(data.posts))
      .catch((err) => (err.status === 401 ? logout() : setError(err.message)))
      .finally(() => setLoading(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleDelete = async (post) => {
    if (!window.confirm(`Delete "${post.title}"? This can't be undone.`)) return
    try {
      await blogApi.remove(adminToken(), post.id)
      setPosts((prev) => prev.filter((p) => p.id !== post.id))
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <>
      <Helmet>
        <title>Blog — Admin — PluggPress</title>
        <meta name="robots" content="noindex" />
      </Helmet>

      <div className="pp-admin min-h-screen bg-[#08080b] text-white">
        <AdminHeader email={adminEmail()} />

        <main className={`${ADMIN_CONTAINER} py-8 sm:py-10`}>
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400 mb-2">Blog</p>
              <h1 className="text-2xl font-bold">Posts</h1>
              <p className="text-white/40 text-sm mt-1">
                Articles and guest posts on{' '}
                <a href="/blog" target="_blank" rel="noreferrer" className="text-amber-400 hover:text-amber-300">
                  pluggpress.com/blog
                </a>
                . Drafts stay hidden until you publish.
              </p>
            </div>
            <Link
              to="/admin/blog/new"
              className="px-4 py-2 bg-amber-400 hover:bg-amber-300 text-black rounded-lg text-sm font-bold transition-colors"
            >
              New post
            </Link>
          </div>

          {error && (
            <div className="mb-6 p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-sm">{error}</div>
          )}

          {loading ? (
            <p className="text-white/40 text-sm">Loading…</p>
          ) : posts.length === 0 ? (
            <div className="border border-white/10 rounded-2xl p-10 text-center">
              <p className="text-white/40 text-sm">No posts yet. Write your first one.</p>
            </div>
          ) : (
            // One column on smaller screens, two side by side on large ones.
            <div className="grid grid-cols-1 2xl:grid-cols-2 gap-3">
              {posts.map((post) => (
                <div key={post.id} className="flex flex-wrap items-center gap-4 p-4 border border-white/10 rounded-2xl bg-white/[0.02]">
                  <div className="w-20 h-12 lg:w-32 lg:h-[4.5rem] rounded-lg overflow-hidden bg-white/[0.05] shrink-0">
                    {post.cover_image_url && <img src={post.cover_image_url} alt="" className="w-full h-full object-cover" />}
                  </div>
                  <div className="flex-1 min-w-[200px]">
                    <Link to={`/admin/blog/${post.id}`} className="font-semibold hover:text-amber-400">
                      {post.title}
                    </Link>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-white/40">
                      <span
                        className={`rounded-full px-2 py-0.5 border ${
                          post.status === 'published'
                            ? 'text-emerald-400 border-emerald-400/30'
                            : 'text-white/50 border-white/15'
                        }`}
                      >
                        {post.status === 'published' ? 'Published' : 'Draft'}
                      </span>
                      {post.is_guest_post && <span className="text-purple-400">Guest post</span>}
                      {post.category && <span className="text-amber-400/80">{categoryLabel(post.category)}</span>}
                      <span>
                        {post.status === 'published' ? formatDate(post.published_at) : `Created ${formatDate(post.created_at)}`}
                      </span>
                      <span className="text-white/25">/blog/{post.slug}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 text-xs">
                    {post.status === 'published' && (
                      <a href={`/blog/${post.slug}`} target="_blank" rel="noreferrer" className="text-white/50 hover:text-white">
                        View
                      </a>
                    )}
                    <Link to={`/admin/blog/${post.id}`} className="text-amber-400 hover:text-amber-300">
                      Edit
                    </Link>
                    <button onClick={() => handleDelete(post)} className="text-red-400/70 hover:text-red-400">
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </main>
      </div>
    </>
  )
}
