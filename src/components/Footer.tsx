
import BrandMark from './BrandMark'
import Reveal from './Reveal'

const mapsUrl =
  'https://www.google.com/maps/search/?api=1&query=MW+Dumagat+River+Resort+Pandan+Antique'

// Edit the wording and links here
const explore = [
  { label: 'Why Choose Us', href: '#why' },
  { label: 'Our Cottages', href: '#cottages' },
  { label: 'Activities', href: '#activities' },
  { label: 'Highlights', href: '#highlights' },
  { label: 'How to Reserve', href: '#steps' },
  { label: 'Location', href: '#visit' },
]

export default function Footer({ onTrack }: { onTrack: () => void }) {
  const linkClass =
    'text-[13px] text-white/80 no-underline transition-colors hover:text-white'

  const headClass =
    'mb-4 text-[11px] font-bold uppercase tracking-[.14em] text-white/55'

  return (
    <footer className="p-3 min-[641px]:p-4">
      <div className="rounded-[18px] bg-deep px-6 py-12 text-white min-[641px]:rounded-[24px] min-[641px]:px-12 min-[641px]:py-16">
        <Reveal>
          <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-8">
            <h2 className="max-w-[640px] text-[clamp(32px,4.4vw,60px)] font-bold leading-[1.05] tracking-[-.035em]">
              Experience nature in a new way.{' '}
              <span className="text-[#cfe0a8]">Visit us.</span>
            </h2>

            <div className="flex flex-wrap gap-3">
              <a
                href="#cottages"
                className="inline-flex min-h-11 items-center justify-center rounded-full bg-white px-6 text-[13px] font-bold text-forest no-underline transition-colors hover:-translate-y-px hover:bg-cream"
              >
                Book Your Stay
              </a>

              <a
                href={mapsUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-11 items-center justify-center rounded-full border border-white/35 px-6 text-[13px] font-bold text-white no-underline transition-colors hover:bg-white/10"
              >
                Find Us on the Map
              </a>
            </div>
          </div>
        </Reveal>

        <div className="my-12 h-px bg-white/15 min-[641px]:my-14" />

        <div className="grid grid-cols-[1.3fr_1fr_1fr] gap-10 max-[900px]:grid-cols-2 max-[640px]:grid-cols-1">
          {/* Resort Information */}
          <div>
            <a
              href="#top"
              className="inline-flex items-center gap-2.5 text-white no-underline"
            >
              <BrandMark />

              <span className="flex flex-col leading-none tracking-[.08em]">
                <strong className="text-sm font-bold">MW DUMAGAT</strong>
                <small className="mt-1 text-[8px] tracking-[.24em]">
                  RIVER RESORT
                </small>
              </span>
            </a>

            <p className="mt-5 max-w-[260px] text-[13px] leading-[1.7] text-white/70">
              Pandan, Antique · A peaceful getaway surrounded by nature along
              the river.
            </p>

            <p className="mt-6 text-[11px] text-white/50">
              © {new Date().getFullYear()} MW Dumagat River Resort. All rights
              reserved.
            </p>
          </div>

          {/* Explore Links */}
          <nav aria-label="Explore">
            <h3 className={headClass}>Explore</h3>

            <ul className="grid gap-3">
              {explore.map((item) => (
                <li key={item.href}>
                  <a href={item.href} className={linkClass}>
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          {/* Guest Information */}
          <nav aria-label="Guest Information">
            <h3 className={headClass}>For Guests</h3>

            <ul className="grid gap-3">
              <li>
                <a href="#cottages" className={linkClass}>
                  Make a Reservation
                </a>
              </li>

              <li>
                <button
                  type="button"
                  onClick={onTrack}
                  className={`${linkClass} border-0 bg-transparent p-0 text-left`}
                >
                  My Reservation
                </button>
              </li>
            </ul>
          </nav>
        </div>
      </div>
    </footer>
  )
}
