import FeatureIcon, { type FeatureIconName } from './FeatureIcon'
import Reveal from './Reveal'

// Edit the wording here
const features: { icon: FeatureIconName; title: string; text: string }[] = [
  {
    icon: 'hut',
    title: 'Riverside cottages',
    text: 'Comfortable cottages and tables close to the river for a day with family and friends.',
  },
  {
    icon: 'kayak',
    title: 'River activities',
    text: 'Enjoy activities on and around the water, and add them straight to your reservation.',
  },
  {
    icon: 'mountain',
    title: 'Natural setting',
    text: 'Surrounded by the natural beauty of Pandan, Antique.',
  },
  {
    icon: 'pot',
    title: 'Room to share meals',
    text: 'Gather around the table for long, unhurried meals with family and friends.',
  },
  {
    icon: 'calendar',
    title: 'Simple booking',
    text: 'Reserve for today online. No account needed.',
  },
  {
    icon: 'tag',
    title: 'Clear rates',
    text: 'See every price upfront, and secure your spot with a 30% downpayment.',
  },
]

export default function WhySection() {
  return (
    <section id="why" className="mx-auto max-w-[1240px] px-[42px] pb-10 pt-[110px] max-[640px]:px-[22px] max-[640px]:pt-[84px]">
      <Reveal>
        <div className="flex items-end justify-between gap-10 max-[640px]:flex-col max-[640px]:items-start max-[640px]:gap-6">
          <div className="max-w-[560px]">
            <span className="mb-4 block text-[10px] font-bold uppercase tracking-[.18em] text-sage">Why us?</span>
            <h2 className="text-[clamp(32px,3.5vw,46px)] font-bold leading-[1.14] tracking-[-.035em] text-forest">
              Why spend your day at our river resort?
            </h2>
          </div>
          <div className="flex flex-wrap gap-3">
            <a
              href="#activities"
              className="inline-flex min-h-11 items-center justify-center rounded-full border border-forest/30 px-6 text-[13px] font-bold text-forest no-underline transition-colors hover:bg-forest/5"
            >
              Browse activities
            </a>
          </div>
        </div>
      </Reveal>

      <div className="mt-14 grid grid-cols-3 gap-x-12 gap-y-12 max-[900px]:grid-cols-2 max-[640px]:mt-10 max-[640px]:grid-cols-1 max-[640px]:gap-y-9">
        {features.map((f, i) => (
          <Reveal key={f.title} delay={(i % 3) * 100}>
            <div>
              <FeatureIcon name={f.icon} />
              <h3 className="mt-5 text-[17px] font-bold tracking-[-.015em] text-forest">{f.title}</h3>
              <p className="mt-2 max-w-[300px] text-[13px] leading-[1.7] text-[#67766f]">{f.text}</p>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  )
}