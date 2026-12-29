import { Routes, Route } from 'react-router-dom'
import Home from './pages/Home.jsx'
import About from './pages/About.jsx'
import Contact from './pages/Contact.jsx'
import SubmitCry808 from './pages/SubmitCry808.jsx'
import SubmitArtistHeat from './pages/SubmitArtistHeat.jsx'
import SubmitGenius from './pages/SubmitGenius.jsx'
import Submit2KOveralls from './pages/Submit2KOveralls.jsx'
import SubmitTriplePress from './pages/SubmitTriplePress.jsx'
import SubmitDoubleFeature from './pages/SubmitDoubleFeature.jsx'
import SubmitCry808Custom1 from './pages/SubmitCry808Custom1.jsx'
import SubmitCompletePress from './pages/SubmitCompletePress.jsx'
import Bundles from './pages/Bundles.jsx'
import AdminLogin from './pages/admin/AdminLogin.jsx'
import AdminDashboard from './pages/admin/AdminDashboard.jsx'
import AdminBlog from './pages/admin/AdminBlog.jsx'
import AdminBlogEditor from './pages/admin/AdminBlogEditor.jsx'
import FinanceOverview from './pages/admin/finance/FinanceOverview.jsx'
import FinanceTransactions from './pages/admin/finance/FinanceTransactions.jsx'
import FinanceSources from './pages/admin/finance/FinanceSources.jsx'
import FinanceReferrals from './pages/admin/finance/FinanceReferrals.jsx'
import AdminGeniusOrders from './pages/admin/AdminGeniusOrders.jsx'
import Blog from './pages/Blog.jsx'
import BlogPost from './pages/BlogPost.jsx'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/about" element={<About />} />
      <Route path="/contact" element={<Contact />} />
      <Route path="/submit-cry808" element={<SubmitCry808 />} />
      <Route path="/submit-artistheat" element={<SubmitArtistHeat />} />
      <Route path="/submit-genius" element={<SubmitGenius />} />
      <Route path="/submit-2koveralls" element={<Submit2KOveralls />} />
      <Route path="/submit-triple-press" element={<SubmitTriplePress />} />
      <Route path="/submit-double-feature" element={<SubmitDoubleFeature />} />
      <Route path="/submit-cry808-custom-1" element={<SubmitCry808Custom1 />} />
      <Route path="/submit-complete-press" element={<SubmitCompletePress />} />
      <Route path="/bundles" element={<Bundles />} />
      <Route path="/blog" element={<Blog />} />
      <Route path="/blog/:slug" element={<BlogPost />} />
      <Route path="/admin/login" element={<AdminLogin />} />
      <Route path="/admin/dashboard" element={<AdminDashboard />} />
      <Route path="/admin/blog" element={<AdminBlog />} />
      <Route path="/admin/blog/new" element={<AdminBlogEditor />} />
      <Route path="/admin/blog/:id" element={<AdminBlogEditor />} />
      <Route path="/admin/finance" element={<FinanceOverview />} />
      <Route path="/admin/finance/transactions" element={<FinanceTransactions />} />
      <Route path="/admin/finance/sources" element={<FinanceSources />} />
      <Route path="/admin/finance/referrals" element={<FinanceReferrals />} />
      <Route path="/admin/genius" element={<AdminGeniusOrders />} />
    </Routes>
  )
}
