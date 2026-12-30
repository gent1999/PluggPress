import { Helmet } from 'react-helmet-async'
import Navbar from '../components/Navbar.jsx'
import HeroImage from '../components/HeroImage.jsx'
import ServiceCard from '../components/ServiceCard.jsx'
import Footer from '../components/Footer.jsx'
import Reviews from '../components/Reviews.jsx'
import GeniusSection from '../components/GeniusSection.jsx'
import BundleOffers from '../components/BundleOffers.jsx'
import cry808Home from '../assets/home/Cry808_Home.png'
import artistHeatHome from '../assets/home/ArtistHeat_Home.png'
import koverallsHome from '../assets/home/2KOveralls_Home.jpg'
import fernyg342Avatar from '../assets/reviews/fernyg342.jpg'
import mrdjnyAvatar from '../assets/reviews/mrdjny.jpg'

const REVIEWS = [
  {
    username: 'fernyg342',
    avatar: fernyg342Avatar,
    country: 'United States',
    comment: "Wrote a dope article about my song, made revisions quickly when I asked him too and was very thoughtful and spot on with what he had to say. Order from this guy, you won't be disappointed!",
  },
  {
    username: 'lacreshahayesra',
    avatar: null,
    country: 'United States',
    comment: 'I will be back!',
  },
  {
    username: 'mrdjny',
    avatar: mrdjnyAvatar,
    country: 'United States',
    comment: 'Another great service thank you so much.',
  },
  {
    username: 'justinbestok',
    avatar: null,
    country: 'India',
    comment: 'Great and fast delivery, will order again.',
  },
  {
    username: 'mrdjny',
    avatar: mrdjnyAvatar,
    country: 'United States',
    comment: 'Thank you for everything, take care.',
  },
  {
    username: 'mrdjny',
    avatar: mrdjnyAvatar,
    country: 'United States',
    comment: 'Thank you for everything, have a great day 😊😁 awesome job 🤝😊',
  },
  {
    username: 'mrdjny',
    avatar: mrdjnyAvatar,
    country: 'United States',
    comment: 'Awesome job thank you so much 😎',
  },
  {
    username: 'bravodaproducer',
    avatar: null,
    country: 'United States',
    comment: '😎😁 Solid blog write-up on the CRY808 feature 📰🔥 Great working with you, take care.',
  },
  {
    username: 'kingmushuben987',
    avatar: null,
    country: 'United States',
    comment: 'Perfect timing and delivery.',
  },
  {
    username: 'lpzchris1',
    avatar: null,
    country: 'United States',
    comment: 'He is absolutely amazing and efficient.',
  },
  {
    username: 'mrdjny',
    avatar: mrdjnyAvatar,
    country: 'United States',
    comment: 'Always great service, communicates well, team player, and makes sure the client is happy.',
  },
  {
    username: 'nashville615tn',
    avatar: null,
    country: 'United States',
    comment: 'Another great job, thank you.',
  },
  {
    username: 'ceo_goat',
    avatar: null,
    country: 'United States',
    comment: 'I like the way the seller described my music in the article, so detailed and professional, and the delivery time was on point. Delivered on time, thanks a million.',
  },
  {
    username: 'jared_999',
    avatar: null,
    country: 'United States',
    comment: 'Great work as always.',
  },
  {
    username: 'muzicboxx',
    avatar: null,
    country: 'United States',
    comment: "Truly amazing work. One of the best freelancers out there. If you're a serious musician, hit him up for top notch professional work 🔥🔥🔥",
  },
  {
    username: 'gent1999',
    avatar: null,
    country: 'United States',
    comment: 'Great article.',
  },
]

const SERVICES = [
  {
    name: 'Cry808',
    domain: 'cry808.com',
    tagline: 'Hip-Hop News',
    description: 'Hip-hop news, interviews, and reviews.',
    url: 'https://cry808.com',
    image: cry808Home,
    accentClass: 'bg-purple-500',
    accentTextClass: 'text-purple-400',
    glowClass: 'bg-purple-500',
    borderColor: 'purple',
    buyNowPath: '/submit-cry808',
    buyNowLabel: 'Buy Now: $5',
  },
  {
    name: 'ArtistHeat',
    domain: 'artistheat.com',
    tagline: 'Music & Culture',
    description: 'Interviews, music reviews, and fashion.',
    url: 'https://artistheat.com',
    image: artistHeatHome,
    accentClass: 'bg-red-500',
    accentTextClass: 'text-red-400',
    glowClass: 'bg-red-500',
    borderColor: 'red',
    buyNowPath: '/submit-artistheat',
    buyNowLabel: 'Buy Now: $5',
  },
  {
    name: '2K Overalls',
    domain: '2koveralls.com',
    tagline: 'Hip-Hop Database',
    description: 'Hip-hop news, artist features, and stats.',
    url: 'https://2koveralls.com',
    image: koverallsHome,
    accentClass: 'bg-[#F57818]',
    accentTextClass: 'text-[#F57818]',
    glowClass: 'bg-[#F57818]',
    borderColor: 'orange',
    // PluggPress form -> the 2K Overalls backend + its Stripe Checkout (2koveralls.com/submit-music keeps working)
    buyNowPath: '/submit-2koveralls',
    buyNowLabel: 'Buy Now: $5',
  },
]

export default function Home() {
  return (
    <>
      <Helmet>
        <title>PluggPress — The Hub for Our Music Sites & Services</title>
        <meta name="description" content="PluggPress is the home base for our music properties and services — Cry808, ArtistHeat, 2K Overalls, and Genius lyrics + artist profiles." />
      </Helmet>

      <div id="top" className="relative isolate min-h-screen bg-[#08080b] text-white">
        <div className="relative isolate overflow-hidden">
          <HeroImage />
          <Navbar />

          {/* Hero — network + reviews, all above the fold */}
          <section id="services" className="max-w-[1240px] mx-auto px-6 pt-6 pb-10">
            <div className="mb-4 max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400 mb-2">Music media network</p>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight">
                Promote your music across the PluggPress network.
              </h1>
              <p className="mt-1.5 text-white/50 text-xs sm:text-sm">
                Articles, Genius publishing, and targeted promotion for independent artists.
              </p>
            </div>
            <div className="grid md:grid-cols-3 gap-4">
              {SERVICES.map((s) => (
                <ServiceCard key={s.name} {...s} />
              ))}
            </div>
          </section>
        </div>

        <GeniusSection />

        <Reviews reviews={REVIEWS} />

        <Footer />
      </div>

      <BundleOffers />
    </>
  )
}
