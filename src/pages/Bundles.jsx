import { Helmet } from 'react-helmet-async'
import { Link } from 'react-router-dom'
import Navbar from '../components/Navbar.jsx'
import Footer from '../components/Footer.jsx'
import { CUSTOM_1_SERVICES } from './SubmitCry808Custom1.jsx'

// Private bundles & packages: UNLISTED (no homepage card, nav link or sitemap
// entry; noindex). Share the URL directly with artists.
const PACKAGES = [
  {
    to: '/submit-double-feature',
    emoji: '🎬',
    kicker: 'Cry808 + ArtistHeat · Bundle',
    name: 'Double Feature Bundle',
    price: '$10',
    services: ['One dedicated article on Cry808', 'One dedicated article on ArtistHeat', '1–2 day turnaround'],
  },
  {
    to: '/submit-complete-press',
    emoji: '📰',
    kicker: 'Cry808 + ArtistHeat + Genius · Bundle',
    name: 'Complete Press Bundle',
    price: '$15',
    services: ['One dedicated article on Cry808', 'One dedicated article on ArtistHeat', 'A Genius lyrics page, formatted, credited and linked to your artist profile', 'Applicable sales tax added at checkout'],
  },
  {
    to: '/submit-cry808-custom-1',
    emoji: '⭐',
    kicker: 'Cry808 · Custom Package',
    name: 'Cry808 Custom 1',
    price: '$5',
    services: CUSTOM_1_SERVICES,
  },
]

export default function Bundles() {
  return (
    <div className="min-h-screen bg-zinc-950 text-white flex flex-col">
      <Helmet>
        <title>Bundles & Packages — PluggPress</title>
      </Helmet>
      {/* Unlisted: never indexed. A plain <meta> (React 19 hoists it into <head>);
          react-helmet-async 2 drops <meta> tags under React 19. nginx also sends X-Robots-Tag. */}
      <meta name="robots" content="noindex, nofollow" />
      <Navbar />

      <div className="flex-1 max-w-4xl mx-auto px-6 py-10 w-full">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400 mb-2">Private</p>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mb-2">Bundles & Packages</h1>
        <p className="text-white/50 text-sm mb-8">Special packages, paid securely through Stripe.</p>

        <div className="grid md:grid-cols-2 gap-4">
          {PACKAGES.map((p) => (
            <div key={p.to} className="flex flex-col border border-white/10 bg-white/[0.02] rounded-xl p-5">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-amber-400/80 mb-2">{p.kicker}</p>
              <div className="flex items-start justify-between gap-3 mb-3">
                <h2 className="text-lg font-bold">{p.emoji} {p.name}</h2>
                <span className="text-lg font-extrabold text-amber-400">{p.price}</span>
              </div>
              <ul className="space-y-1.5 text-xs text-white/60 mb-5 flex-1">
                {p.services.map((s) => (
                  <li key={s} className="flex items-start gap-2">
                    <span className="text-amber-400" aria-hidden="true">✓</span><span>{s}</span>
                  </li>
                ))}
              </ul>
              <Link to={p.to} className="block text-center py-3 bg-amber-400 hover:bg-amber-300 text-black text-sm font-bold rounded-lg transition-colors">
                Get {p.name} →
              </Link>
            </div>
          ))}
        </div>
      </div>

      <Footer />
    </div>
  )
}
