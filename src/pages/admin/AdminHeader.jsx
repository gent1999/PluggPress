import { Link, NavLink } from 'react-router-dom'
import { useAdminLogout } from './adminAuth.js'
import Logo from '../../components/Logo.jsx'

// Width shared by every admin page: fills big screens (up to ~1800px) instead of
// stopping at 1024px; side padding grows with the screen.
export const ADMIN_CONTAINER = 'mx-auto w-full max-w-[112rem] px-4 sm:px-6 lg:px-8'

const tabClass = ({ isActive }) =>
  `text-sm px-3 py-1.5 rounded-lg transition-colors ${isActive ? 'bg-white/10 text-white' : 'text-white/50 hover:text-white'}`

// Shared header for the admin pages: logo, Dashboard / Blog / Finance / Genius tabs, account + log out.
export default function AdminHeader({ email }) {
  const logout = useAdminLogout()
  return (
    <header className="border-b border-white/10">
      <div className={`${ADMIN_CONTAINER} py-4 flex flex-wrap items-center justify-between gap-3`}>
        <div className="flex items-center gap-3 sm:gap-5">
          <Link to="/admin/dashboard">
            <Logo className="w-24 sm:w-28" />
          </Link>
          <nav className="flex flex-wrap items-center gap-1">
            <NavLink to="/admin/dashboard" className={tabClass}>
              Dashboard
            </NavLink>
            <NavLink to="/admin/blog" className={tabClass}>
              Blog
            </NavLink>
            <NavLink to="/admin/finance" className={tabClass}>
              Finance
            </NavLink>
            <NavLink to="/admin/genius" className={tabClass}>
              Genius
            </NavLink>
          </nav>
        </div>
        <div className="flex items-center gap-4">
          {email && <span className="hidden sm:inline text-white/40 text-sm">{email}</span>}
          <button
            onClick={logout}
            className="text-sm text-white/60 hover:text-white border border-white/10 hover:border-white/30 rounded-lg px-3 py-1.5 transition-colors"
          >
            Log out
          </button>
        </div>
      </div>
    </header>
  )
}
