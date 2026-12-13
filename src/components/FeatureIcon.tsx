export type FeatureIconName = 'hut' | 'kayak' | 'mountain' | 'pot' | 'calendar' | 'tag'

const P = '#173c31' // forest green
const A = '#c99151' // warm amber accent
const C = '#f7f3ea' // cream

const shapes: Record<FeatureIconName, React.ReactNode> = {
  hut: (
    <>
      <path d="M4 24 24 7l20 17-3.5 3.5L24 13.5 7.5 27.5Z" fill={P} />
      <rect x="11" y="25" width="26" height="16" rx="2" fill={P} />
      <rect x="20" y="30" width="8" height="11" rx="1.5" fill={A} />
    </>
  ),
  kayak: (
    <>
      <path d="M5 21c8-6 30-6 38 0-8 6-30 6-38 0Z" fill={P} />
      <path d="M17 21h14" stroke={C} strokeWidth="2.5" strokeLinecap="round" />
      <path d="M5 33q4.75-5 9.5 0t9.5 0t9.5 0t9.5 0" stroke={A} strokeWidth="3" strokeLinecap="round" fill="none" />
      <path d="M5 41q4.75-5 9.5 0t9.5 0t9.5 0t9.5 0" stroke={P} strokeWidth="3" strokeLinecap="round" fill="none" />
    </>
  ),
  mountain: (
    <>
      <circle cx="35" cy="13" r="5.5" fill={A} />
      <path d="M3 41 18 15l10 17 5.5-8L45 41Z" fill={P} />
    </>
  ),
  pot: (
    <>
      <path d="M18 18c-2-3 2-5 0-9M24 18c-2-3 2-5 0-9M30 18c-2-3 2-5 0-9" stroke={A} strokeWidth="2.5" strokeLinecap="round" fill="none" />
      <rect x="6" y="21" width="36" height="5" rx="2.5" fill={A} />
      <path d="M9 27h30v7a8 8 0 0 1-8 8H17a8 8 0 0 1-8-8Z" fill={P} />
    </>
  ),
  calendar: (
    <>
      <rect x="7" y="11" width="34" height="31" rx="4.5" fill={P} />
      <path d="M7 20v-4.5A4.5 4.5 0 0 1 11.5 11h25A4.5 4.5 0 0 1 41 15.5V20Z" fill={A} />
      <path d="M16 7v8M32 7v8" stroke={P} strokeWidth="3.5" strokeLinecap="round" />
      <path d="m16.5 30.5 5 5 10-10.5" stroke={C} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </>
  ),
  tag: (
    <>
      <path d="M7 7h17l18 18-17 17L7 24Z" fill={P} stroke={P} strokeWidth="3" strokeLinejoin="round" />
      <circle cx="16" cy="16" r="3.5" fill={A} />
      <path d="M21 22l9 9" stroke={C} strokeWidth="3" strokeLinecap="round" />
    </>
  ),
}

export default function FeatureIcon({ name, size = 44 }: { name: FeatureIconName; size?: number }) {
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true">
      {shapes[name]}
    </svg>
  )
}