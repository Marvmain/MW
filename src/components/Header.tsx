import { useEffect, useState } from 'react'
import BrandMark from './BrandMark'
import Icon from './Icon'

const links = [
  { label: 'Cottages', href: '#cottages', id: 'cottages' },
  { label: 'Activities', href: '#activities', id: 'activities' },
  { label: 'Our Place', href: '#visit', id: 'visit' },
] as const

// Page sections from top to bottom, used to know which menu link is current
const ORDER = ['cottages', 'activities', 'highlights', 'steps', 'visit']

export default function Header({ onTrack, onReserve }: { onTrack: () => void; onReserve: () => void }) {
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [current, setCurrent] = useState('')

  useEffect(() => {
    let frame = 0
    function update() {
      frame = 0
      setScrolled(window.scrollY > 8)
      let active = ''
      for (const id of ORDER) {
        const el = document.getElementById(id)
        if (el && el.getBoundingClientRect().top <= 140) active = id
      }
      setCurrent(active)
    }
    function onScroll() {
      if (!frame) frame = window.requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      if (frame) window.cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  // Transparent over the hero photo; solid once the page scrolls or the mobile menu is open
  const solid = scrolled || open

  const linkClass = (active: boolean) => {
    const color = solid
      ? active
        ? 'text-forest'
        : 'text-[#50665d] hover:text-forest'
      : active
        ? 'text-forest min-[901px]:text-white'
        : 'text-[#50665d] hover:text-forest min-[901px]:text-white/85 min-[901px]:hover:text-white'
    const line = solid ? 'after:bg-[#789068]' : 'after:bg-[#789068] min-[901px]:after:bg-white'
    const scale = active ? 'after:scale-x-100' : 'after:scale-x-0 hover:after:scale-x-100'
    return `relative inline-flex items-center border-0 bg-transparent text-[13px] font-semibold no-underline transition-colors after:absolute after:-bottom-1.5 after:left-0 after:h-px after:w-full after:origin-left after:transition-transform after:duration-300 ${color} ${line} ${scale}`
  }

  const ctaClass = `inline-flex min-h-10 items-center justify-center rounded-full px-6 text-[13px] font-bold no-underline transition-colors hover:-translate-y-px ${
    solid
      ? 'bg-forest text-white hover:brightness-105'
      : 'bg-forest text-white min-[901px]:bg-white min-[901px]:text-forest min-[901px]:hover:bg-cream'
  }`

  return (
    <header
      className={`fixed inset-x-0 top-0 z-30 border-b transition-[background-color,box-shadow] duration-300 ${
        solid ? 'border-[#ded8cc] bg-paper/95 shadow-[0_6px_24px_rgba(31,54,44,.08)] backdrop-blur' : 'border-transparent bg-transparent'
      }`}
    >
      <div
        className={`flex items-center justify-between px-9 transition-[height] duration-300 min-[641px]:px-14 ${
          scrolled ? 'h-[62px]' : 'h-[84px]'
        }`}
      >
        <a href="#top" className={`inline-flex items-center gap-2.5 no-underline transition-colors ${solid ? 'text-forest' : 'text-white'}`}>
          <BrandMark />
          <span className="flex flex-col leading-none tracking-[.08em]">
            <strong className="text-sm font-bold">MW DUMAGAT</strong>
            <small className="mt-1 text-[8px] tracking-[.24em]">RIVER RESORT</small>
          </span>
        </a>

        <nav
          className={`absolute left-0 right-0 top-full flex flex-col items-stretch gap-5 border-b border-[#d8d3ca] bg-paper p-6 transition-[opacity,translate,visibility] duration-200 ${
            open ? 'visible translate-y-0 opacity-100' : 'invisible -translate-y-2 opacity-0'
          } min-[901px]:visible min-[901px]:static min-[901px]:translate-y-0 min-[901px]:flex-row min-[901px]:items-center min-[901px]:gap-8 min-[901px]:border-0 min-[901px]:bg-transparent min-[901px]:p-0 min-[901px]:opacity-100`}
        >
          {links.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={() => setOpen(false)}
              aria-current={current === link.id ? 'true' : undefined}
              className={linkClass(current === link.id)}
            >
              {link.label}
            </a>
          ))}
          <button
            type="button"
            onClick={() => {
              setOpen(false)
              onTrack()
            }}
            className={linkClass(false)}
          >
            My booking
          </button>
          <button
            type="button"
            onClick={() => {
              setOpen(false)
              onReserve()
            }}
            className={ctaClass}
          >
            Reserve now
          </button>
        </nav>

        <button
          onClick={() => setOpen(!open)}
          aria-label="Toggle menu"
          aria-expanded={open}
          className={`border-0 bg-transparent min-[901px]:hidden ${solid ? 'text-forest' : 'text-white'}`}
        >
          <Icon name={open ? 'close' : 'menu'} />
        </button>
      </div>
    </header>
  )
}