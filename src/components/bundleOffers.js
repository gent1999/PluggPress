import cry808Logo from '../assets/bundle/cry808.webp'
import artistHeatLogo from '../assets/bundle/artistheat.webp'
import overallsLogo from '../assets/bundle/2koveralls.webp'

// Floating bundle offers (components/BundleOffers.jsx). To add a bundle, add one entry:
//   id          unique key
//   tab         short label for the floating list ("Double Feature")
//   price/was   shown as "$9" and a struck-through "$10"
//   save        badge text
//   titleTop / titleBottom   the two lines of the popup heading
//   subtitle, note           lines under the heading and under the price
//   pubs        logos shown in the popup; pubsCaption optional line above them
//   cta / href  the purchase button and the page it opens
//   autoOpen    true for AT MOST ONE offer: it opens by itself on the homepage, once per session
export const PUBLICATIONS = {
  cry808: { name: 'Cry808', logo: cry808Logo, tile: 'bg-black border-purple-500/70 shadow-[0_0_18px_-6px_rgba(168,85,247,0.8)]', text: 'text-purple-400' },
  artistheat: { name: 'ArtistHeat', logo: artistHeatLogo, tile: 'bg-white border-red-500/80 shadow-[0_0_18px_-6px_rgba(239,68,68,0.8)]', text: 'text-red-400' },
  '2koveralls': { name: '2K Overalls', logo: overallsLogo, tile: 'bg-[#F57818] border-[#F57818] shadow-[0_0_18px_-6px_rgba(245,120,24,0.9)]', text: 'text-[#F57818]' },
}

export const BUNDLE_OFFERS = [
  {
    id: 'double_feature',
    tab: 'Double Feature',
    price: '$9',
    was: '$10',
    save: 'Save $1',
    titleTop: 'Double',
    titleBottom: 'Feature',
    subtitle: 'Pick any two publications. Two published articles.',
    pubsCaption: 'Choose any 2',
    pubs: ['cry808', 'artistheat', '2koveralls'],
    note: '2 articles · one Stripe payment · 1–2 day turnaround',
    cta: 'Choose Your 2 Features',
    href: '/submit-double-feature',
    autoOpen: false,
  },
  {
    id: 'triple_press',
    tab: '3 in 1 Bundle',
    price: '$13',
    was: '$15',
    save: 'Save $2',
    titleTop: '3 in 1',
    titleBottom: 'Press Bundle',
    subtitle: 'One submission. Three published articles.',
    pubs: ['cry808', 'artistheat', '2koveralls'],
    note: '3 articles · one Stripe payment · 1–2 day turnaround',
    cta: 'Get All 3 Features',
    href: '/submit-triple-press',
    autoOpen: true,
  },
]
