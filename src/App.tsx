import { useState } from 'react'
import Header from './components/Header'
import Hero from './components/Hero'
import AvailabilityBar from './components/AvailabilityBar'
import WhySection from './components/WhySection'
import CottagesSection from './components/CottagesSection'
import ActivitiesSection from './components/ActivitiesSection'
import VideoSection from './components/VideoSection'
import ProcessSection from './components/ProcessSection'
import LocationSection from './components/LocationSection'
import Footer from './components/Footer'
import TrackModal from './components/TrackModal'
import AdminApp from './pages/AdminApp'
import type { AvailabilityResult } from './types'

function GuestSite() {
  const [availability, setAvailability] = useState<AvailabilityResult | null>(null)
  const [refresh, setRefresh] = useState(0)
  const [trackOpen, setTrackOpen] = useState(false)
  const [reserveSignal, setReserveSignal] = useState(0)
  const [dismissedReserveSignal, setDismissedReserveSignal] = useState(0)

  return (
    <div className="min-h-screen" id="top">
      <Header onTrack={() => setTrackOpen(true)} onReserve={() => setReserveSignal((n) => n + 1)} />
      <Hero />
      <AvailabilityBar onResult={setAvailability} refreshSignal={refresh} />
      <WhySection />
      <VideoSection />
      <CottagesSection
        availability={availability}
        onBooked={() => setRefresh((n) => n + 1)}
        reserveSignal={reserveSignal}
        dismissedReserveSignal={dismissedReserveSignal}
        onReserveDismiss={() => setDismissedReserveSignal(reserveSignal)}
      />
      <ActivitiesSection />
      <ProcessSection />
      <LocationSection />
      <Footer onTrack={() => setTrackOpen(true)} />
      {trackOpen && <TrackModal onClose={() => setTrackOpen(false)} />}
    </div>
  )
}

export default function App() {
  if (window.location.pathname.startsWith('/admin')) return <AdminApp />
  return <GuestSite />
}