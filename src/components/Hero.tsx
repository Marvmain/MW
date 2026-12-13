const heroPhoto =
  '/images/Cinematic.png';

export default function Hero() {
  return (
    <section className="p-3 min-[641px]:p-4">
      <div
        className="relative flex h-[calc(100svh-24px)] max-h-[800px] min-h-[560px] items-end overflow-hidden rounded-[18px] bg-cover bg-center px-6 pb-8 pt-28 text-white min-[641px]:h-[calc(100svh-32px)] min-[641px]:rounded-[24px] min-[641px]:px-10 min-[641px]:pb-10"
        style={{
          backgroundImage: `linear-gradient(180deg, rgba(10,30,22,.55) 0%, rgba(10,30,22,0) 30%), linear-gradient(0deg, rgba(10,30,22,.8) 0%, rgba(10,30,22,.25) 45%, rgba(10,30,22,0) 72%), url(${heroPhoto})`,
        }}
      >
        <div className="flex w-full flex-wrap items-end justify-between gap-x-10 gap-y-6">
          <h1 className="max-w-[760px] animate-rise-in text-[clamp(40px,6.2vw,84px)] font-bold leading-[1.02] tracking-[-.035em]">
            Slow down.
            <br />
            Let the <span className="text-[#cfe0a8]">river</span> lead.
          </h1>

          <div className="max-w-[330px] animate-rise-in max-[640px]:max-w-full" style={{ animationDelay: '200ms' }}>
            <p className="text-[13px] leading-[1.7] text-white/85 min-[641px]:text-sm">
              Simple cottages, cool water, and unhurried days surrounded by the natural beauty of Antique.
            </p>
            <a
              href="#cottages"
              className="mt-5 inline-flex min-h-11 items-center justify-center rounded-full bg-white px-6 text-[13px] font-bold text-forest no-underline transition-colors hover:-translate-y-px hover:bg-cream"
            >
              Reserve now
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}