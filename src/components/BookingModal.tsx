import { Fragment, useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { formatVisitDateShort, todayInManila } from '../lib/dates'
import { imageUrl } from '../lib/images'
import { peso } from '../lib/money'
import { formatMobile } from '../lib/format'
import { useModal } from '../lib/useModal'
import { useFeedback } from './Feedback'
import type { Activity, AvailabilityResult, Cottage, ReservationResult } from '../types'
import Icon from './Icon'
import PaymentStep from './PaymentStep'
import Stepper from './Stepper'

const MOBILE_RE = /^(09|\+639)\d{9}$/

type Phase = 'details' | 'payment' | 'done'
type Errors = { cottages?: string; name?: string; phone?: string }

const labelClass = 'mb-2 block text-[13px] font-semibold text-[#5f7066]'
const errClass = 'mt-2 text-[12px] font-semibold text-[#ae673c]'
const sectionHead = 'text-[20px] font-bold tracking-[-.02em] text-forest'
const inputClass = (invalid?: boolean) =>
  `h-[52px] w-full scroll-mb-44 scroll-mt-28 rounded-[14px] border bg-white px-4 text-[16px] text-forest outline-none transition-colors placeholder:text-[#9aa7a0] focus:border-[#30624d] focus:ring-2 focus:ring-[#30624d]/15 ${
    invalid ? 'border-[#d98b6a]' : 'border-[#d9e2d9]'
  }`
const primaryBtn =
  'inline-flex min-h-[54px] items-center justify-center gap-2 rounded-[14px] bg-[#285444] px-7 text-[16px] font-bold text-white transition-colors hover:bg-[#214638] disabled:opacity-60'

function StepBar({ step }: { step: 1 | 2 | 3 }) {
  const items = ['Details', 'Payment', 'Review']
  return (
    <ol className="mb-8 mt-6 flex items-center gap-3 max-[640px]:mb-6 max-[640px]:gap-2" aria-label="Progress">
      {items.map((label, i) => {
        const n = i + 1
        const done = n < step
        const current = n === step
        return (
          <Fragment key={label}>
            <li aria-current={current ? 'step' : undefined} className="flex shrink-0 items-center gap-2.5">
              <span
                className={`grid h-8 w-8 place-items-center rounded-full text-[13px] font-bold ${
                  done || current ? 'bg-[#285444] text-white' : 'bg-[#e8eee8] text-[#7e8c84]'
                }`}
              >
                {done ? <Icon name="check" size={15} /> : n}
              </span>
              <span
                className={`text-[15px] font-semibold ${current ? 'text-forest' : done ? 'text-[#285444]' : 'text-[#7e8c84]'} ${
                  current ? '' : 'max-[640px]:hidden'
                }`}
              >
                {label}
              </span>
            </li>
            {i < items.length - 1 && <li aria-hidden="true" className={`h-px min-w-4 flex-1 ${done ? 'bg-[#285444]' : 'bg-[#d9e2d9]'}`} />}
          </Fragment>
        )
      })}
    </ol>
  )
}

type Props = {
  cottages: Cottage[]
  initialId: string
  availability: AvailabilityResult | null
  onClose: () => void
  onBooked: () => void
}

export default function BookingModal({ cottages, initialId, availability, onClose, onBooked }: Props) {
  const panelRef = useRef<HTMLDivElement>(null)
  useModal(panelRef, onClose)
  const { toast } = useFeedback()

  const [activities, setActivities] = useState<Activity[]>([])
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [guests, setGuests] = useState(2)
  const [pickedCottages, setPickedCottages] = useState<Record<string, number>>(() => ({ [initialId]: 1 }))
  const [pickedActs, setPickedActs] = useState<Record<string, number>>({})
  const [addOpen, setAddOpen] = useState(false)
  const [priceOpen, setPriceOpen] = useState(false)
  const [errors, setErrors] = useState<Errors>({})
  const [serverError, setServerError] = useState('')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<ReservationResult | null>(null)
  const [paid, setPaid] = useState(false)

  const phase: Phase = !result ? 'details' : paid ? 'done' : 'payment'
  const readOnly = phase !== 'details'

  useEffect(() => {
    let cancelled = false
    supabase
      .from('activities')
      .select('*')
      .order('sort_order')
      .order('created_at')
      .then(({ data }) => {
        if (!cancelled && data) setActivities(data as Activity[])
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    panelRef.current?.scrollTo({ top: 0 })
  }, [phase])

  // Cottages and money
  const slotById = new Map((availability?.rows ?? []).map((r) => [r.cottage_id, r]))
  const maxFor = (c: Cottage) => Math.min(20, slotById.get(c.id)?.remaining ?? c.units)
  const isFull = (c: Cottage) => (slotById.get(c.id)?.remaining ?? 1) <= 0
  const chosen = cottages.filter((c) => c.id in pickedCottages)
  const addable = cottages.filter((c) => !(c.id in pickedCottages))
  const chosenActs = activities.filter((a) => a.id in pickedActs)

  const cottageCents = chosen.reduce((s, c) => s + Math.round(c.price * 100) * pickedCottages[c.id], 0)
  const actsCents = chosenActs.reduce((s, a) => s + Math.round(a.price * 100) * pickedActs[a.id], 0)
  const totalCents = result ? Math.round(result.total * 100) : cottageCents + actsCents
  const downCents = result ? Math.round(result.downpayment * 100) : Math.round(totalCents * 0.3)
  const balanceCents = totalCents - downCents

  function addCottage(c: Cottage) {
    setPickedCottages((p) => ({ ...p, [c.id]: 1 }))
    setAddOpen(false)
    setErrors((e) => ({ ...e, cottages: undefined }))
  }

  function removeCottage(id: string) {
    setPickedCottages((p) => {
      const next = { ...p }
      delete next[id]
      return next
    })
  }

  function toggleActivity(a: Activity) {
    setPickedActs((p) => {
      const next = { ...p }
      if (a.id in next) delete next[a.id]
      else next[a.id] = 1
      return next
    })
  }

  async function submit(e?: React.FormEvent) {
    e?.preventDefault()
    setServerError('')
    const next: Errors = {}
    const cleanName = name.trim()
    const cleanPhone = phone.replace(/[\s-]/g, '')

    if (chosen.length === 0) next.cottages = 'Please choose at least one cottage.'
    else {
      const bad = chosen.find((c) => pickedCottages[c.id] > maxFor(c))
      if (bad) next.cottages = maxFor(bad) <= 0 ? `${bad.name} is no longer available today.` : `Only ${maxFor(bad)} left of ${bad.name}.`
    }
    if (cleanName.length < 2 || cleanName.length > 100) next.name = 'Please enter your full name.'
    if (!MOBILE_RE.test(cleanPhone)) next.phone = 'Enter a valid mobile number, like 0917 123 4567.'

    setErrors(next)
    if (Object.keys(next).length > 0) {
      const target = next.name ? 'bk-name' : next.phone ? 'bk-phone' : null
      if (target) document.getElementById(target)?.focus()
      return
    }

    setBusy(true)
    const { data, error } = await supabase.rpc('create_reservation', {
      p_cottages: chosen.map((c) => ({ cottage_id: c.id, quantity: pickedCottages[c.id] })),
      p_guest_name: cleanName,
      p_guest_phone: cleanPhone,
      p_guests: guests,
      p_activities: chosenActs.map((a) => ({ activity_id: a.id, quantity: pickedActs[a.id] })),
    })
    setBusy(false)

    if (error) {
      setServerError(error.code === 'P0001' ? error.message : 'Something went wrong. Please try again.')
      onBooked()
      return
    }
    const created = data as ReservationResult
    setResult(created)
    try {
      localStorage.setItem('mw-last-reference', created.reference)
    } catch {
      /* storage unavailable */
    }
    onBooked()
  }

  async function copyReference() {
    if (!result) return
    try {
      await navigator.clipboard.writeText(result.reference)
      toast('Reference copied.')
    } catch {
      toast('Could not copy. Please write it down.', 'error')
    }
  }

  const firstName = name.trim().split(' ')[0]
  const title = phase === 'details' ? 'Guest details' : phase === 'payment' ? 'Payment' : 'Review'

  const thumb = (c: Cottage, size: string) => {
    const url = imageUrl(c.image_path)
    return url ? (
      <img src={url} alt="" className={`${size} shrink-0 rounded-[14px] object-cover`} />
    ) : (
      <span className={`${size} grid shrink-0 place-items-center rounded-[14px] bg-[#dfe9d9] text-[#789068]`}>
        <Icon name="leaf" size={20} />
      </span>
    )
  }

  // The cottage cards. Shown in the right panel on desktop and at the top of the form on phones and tablets.
  const renderCottages = () => (
    <>
      <ul className="grid gap-3">
        {chosen.map((c) => {
          const slot = slotById.get(c.id)
          return (
            <li key={c.id} className="rounded-[18px] bg-white p-3.5 shadow-[0_1px_2px_rgba(27,56,44,.06)]">
              <div className="flex flex-wrap items-center gap-3.5">
                {thumb(c, 'h-16 w-16')}
                <div className="min-w-0 flex-1 basis-40">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <p className="text-[17px] font-bold text-forest">{c.name}</p>
                    {!readOnly && slot && (
                      <span className="rounded-full bg-[#e3eee4] px-2.5 py-0.5 text-[12px] font-semibold text-[#2f694d]">
                        {c.units > 1 ? `${slot.remaining} left today` : 'Available today'}
                      </span>
                    )}
                  </div>
                  <p className="text-[13px] text-[#728078]">{[c.option, c.price_note].filter(Boolean).join(' · ')}</p>
                  <p className="mt-0.5 text-[15px] font-bold text-forest">{peso(Math.round(c.price * 100))}</p>
                </div>
                {readOnly ? (
                  <span className="text-[15px] font-bold text-forest">× {pickedCottages[c.id]}</span>
                ) : (
                  <div className="flex shrink-0 flex-col items-end gap-2 max-[640px]:basis-full max-[640px]:flex-row-reverse max-[640px]:items-center max-[640px]:justify-between">
                    <Stepper
                      value={pickedCottages[c.id]}
                      onChange={(n) => {
                        setPickedCottages((p) => ({ ...p, [c.id]: n }))
                        setErrors((er) => ({ ...er, cottages: undefined }))
                      }}
                      min={1}
                      max={Math.max(1, maxFor(c))}
                      label={`${c.name} quantity`}
                    />
                    {chosen.length > 1 ? (
                      <button
                        type="button"
                        onClick={() => removeCottage(c.id)}
                        className="min-h-9 text-[13px] font-semibold text-[#8a958f] underline hover:text-[#ae673c]"
                      >
                        Remove
                      </button>
                    ) : (
                      <span className="hidden text-[13px] text-[#728078] max-[640px]:inline">Quantity</span>
                    )}
                  </div>
                )}
              </div>
            </li>
          )
        })}
      </ul>

      {errors.cottages && (
        <p role="alert" className={errClass}>
          {errors.cottages}
        </p>
      )}

      {!readOnly && addable.length > 0 && (
        <div className="mt-3">
          <button
            type="button"
            onClick={() => setAddOpen(!addOpen)}
            aria-expanded={addOpen}
            className="flex min-h-[52px] w-full items-center justify-center rounded-[14px] border border-dashed border-[#b9c8be] text-[15px] font-semibold text-forest transition-colors hover:bg-white/70"
          >
            + Add another cottage
          </button>
          {addOpen && (
            <ul className="mt-2 grid gap-2">
              {addable.map((c) => {
                const full = isFull(c)
                const slot = slotById.get(c.id)
                return (
                  <li key={c.id} className={`flex items-center gap-3 rounded-[14px] bg-white p-3 ${full ? 'opacity-55' : ''}`}>
                    {thumb(c, 'h-12 w-12')}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-bold text-forest">
                        {c.name}
                        {c.option ? ` · ${c.option}` : ''}
                      </p>
                      <p className="text-[12px] text-[#728078]">
                        {peso(Math.round(c.price * 100))} · {full ? 'Fully booked' : slot && c.units > 1 ? `${slot.remaining} left` : 'Available'}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={full}
                      onClick={() => addCottage(c)}
                      className="min-h-10 rounded-[10px] bg-[#285444] px-4 text-[13px] font-bold text-white disabled:opacity-40"
                    >
                      Add
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}
    </>
  )

  const renderPriceRows = () => (
    <div className="grid gap-3 text-[15px]">
      <div className="flex justify-between gap-4">
        <span className="text-[#5f7066]">{chosen.length > 1 ? 'Cottages' : 'Cottage'}</span>
        <span className="font-semibold text-forest">{peso(cottageCents)}</span>
      </div>
      {chosenActs.map((a) => (
        <div key={a.id} className="flex justify-between gap-4">
          <span className="text-[#5f7066]">
            {a.name}
            {a.option ? ` · ${a.option}` : ''} × {pickedActs[a.id]}
          </span>
          <span className="font-semibold text-forest">{a.price === 0 ? 'Free' : peso(Math.round(a.price * 100) * pickedActs[a.id])}</span>
        </div>
      ))}
      <div className="flex justify-between gap-4 border-t border-[#dbe4db] pt-3 text-[16px]">
        <strong className="text-forest">Total</strong>
        <strong className="text-forest">{peso(totalCents)}</strong>
      </div>
    </div>
  )

  const renderDue = () => (
    <div className="flex items-end justify-between gap-3">
      <div>
        <p className="text-[14px] text-[#5f7066]">Due now</p>
        <p className="text-[16px] font-bold text-forest">30% downpayment</p>
      </div>
      <div className="text-right">
        <strong className="block text-[40px] font-extrabold leading-none tracking-[-.03em] text-forest">{peso(downCents)}</strong>
        <span className="mt-2 block text-[13px] text-[#5f7066]">Balance on arrival: {peso(balanceCents)}</span>
      </div>
    </div>
  )

  return (
    <div
      className="fixed inset-0 z-[100] grid animate-fade-in place-items-center bg-[rgba(11,30,23,.72)] p-3 min-[641px]:p-5 max-[640px]:p-0"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-title"
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className="relative grid max-h-[94vh] w-[min(1080px,100%)] animate-modal-in grid-cols-[1.45fr_1fr] overflow-y-auto rounded-[22px] bg-white shadow-[0_30px_80px_rgba(0,0,0,.28)] outline-none max-[900px]:grid-cols-1 max-[640px]:h-[100dvh] max-[640px]:max-h-none max-[640px]:w-full max-[640px]:rounded-none"
      >
        {/* Phone: sticky top bar */}
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-[#e3ebe3] bg-white/95 px-5 py-2.5 backdrop-blur min-[641px]:hidden">
          <span className="text-[12px] font-bold uppercase tracking-[.16em] text-sage">Reserve your day</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid h-11 w-11 place-items-center rounded-full text-[#546a61] hover:bg-[#f4f7f3]"
          >
            <Icon name="close" />
          </button>
        </header>

        {/* Tablet and desktop: close button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-4 top-4 z-20 grid h-11 w-11 place-items-center rounded-full bg-white text-[#546a61] shadow-[0_2px_10px_rgba(0,0,0,.12)] hover:bg-[#f4f7f3] max-[640px]:hidden"
        >
          <Icon name="close" />
        </button>

        {/* LEFT: steps */}
        <section className="px-11 pb-10 pt-10 max-[900px]:px-8 max-[640px]:px-5 max-[640px]:pb-8 max-[640px]:pt-6">
          <p className="text-[15px] text-[#5f7066]">Today · {formatVisitDateShort(todayInManila())}</p>
          <h2 id="booking-title" className="mt-5 text-[36px] font-bold leading-[1.05] tracking-[-.035em] text-forest max-[640px]:mt-3 max-[640px]:text-[30px]">
            {title}
          </h2>
          <p className="mt-3 text-[13px] font-bold uppercase tracking-[.2em] text-[#5f7a6b]">
            {phase === 'done' ? 'Reservation received' : 'Complete your reservation'}
          </p>
          <StepBar step={phase === 'details' ? 1 : phase === 'payment' ? 2 : 3} />

          {phase === 'details' && (
            <form id="booking-form" onSubmit={submit} noValidate className="animate-step-in">
              {/* Phone and tablet: the cottage cards come first */}
              <div className="mb-9 min-[901px]:hidden">
                <h3 className={sectionHead}>Your cottage</h3>
                <div className="mt-4">{renderCottages()}</div>
              </div>

              <h3 className={sectionHead}>Your details</h3>
              <div className="mt-5 grid gap-5">
                <div>
                  <label htmlFor="bk-name" className={labelClass}>
                    Full name
                  </label>
                  <input
                    id="bk-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    autoComplete="name"
                    enterKeyHint="next"
                    maxLength={100}
                    placeholder="Maria Santos"
                    aria-invalid={!!errors.name}
                    className={inputClass(!!errors.name)}
                  />
                  {errors.name && <p className={errClass}>{errors.name}</p>}
                </div>
                <div>
                  <label htmlFor="bk-phone" className={labelClass}>
                    Mobile number
                  </label>
                  <input
                    id="bk-phone"
                    value={phone}
                    onChange={(e) => setPhone(formatMobile(e.target.value))}
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="0917 123 4567"
                    aria-invalid={!!errors.phone}
                    className={inputClass(!!errors.phone)}
                  />
                  {errors.phone && <p className={errClass}>{errors.phone}</p>}
                </div>
                <div className="flex items-center justify-between gap-3 rounded-[14px] border border-[#d9e2d9] px-4 py-3">
                  <div>
                    <span className="block text-[15px] font-semibold text-forest">Number of guests</span>
                    <span className="block text-[13px] text-[#728078]">Everyone visiting today</span>
                  </div>
                  <Stepper value={guests} onChange={setGuests} min={1} max={50} label="guests" />
                </div>
              </div>

              {activities.length > 0 && (
                <div className="mt-9">
                  <h3 className={sectionHead}>
                    Add-ons <span className="font-normal text-[#728078]">(optional)</span>
                  </h3>
                  <div className="mt-4 grid gap-3">
                    {activities.map((a) => {
                      const on = a.id in pickedActs
                      const note = [a.price_note, a.stock !== null ? 'Limited stock' : null].filter(Boolean).join(' · ')
                      return (
                        <div
                          key={a.id}
                          className={`rounded-[14px] border transition-colors ${on ? 'border-[#285444] bg-[#f6faf5]' : 'border-[#d9e2d9] bg-white'}`}
                        >
                          <label className="flex cursor-pointer items-center gap-4 p-4">
                            <input
                              type="checkbox"
                              checked={on}
                              onChange={() => toggleActivity(a)}
                              className="h-5 w-5 shrink-0 rounded accent-[#285444]"
                            />
                            <span className="min-w-0 flex-1">
                              <span className="block text-[15px] font-semibold text-forest">
                                {a.name}
                                {a.option ? ` · ${a.option}` : ''}
                              </span>
                              {note && <span className="block text-[13px] text-[#728078]">{note}</span>}
                            </span>
                            <span className="text-[15px] font-bold text-forest">{a.price === 0 ? 'Free' : peso(Math.round(a.price * 100))}</span>
                          </label>
                          {on && (
                            <div className="flex items-center justify-between border-t border-[#e3ebe3] px-4 py-3">
                              <span className="text-[13px] text-[#5f7066]">Quantity</span>
                              <Stepper
                                value={pickedActs[a.id]}
                                onChange={(n) => setPickedActs((p) => ({ ...p, [a.id]: n }))}
                                min={1}
                                max={50}
                                label={`${a.name} quantity`}
                              />
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              <p className="mt-8 text-[14px] leading-[1.7] text-[#6b7b72]">
                We hold your cottage while you pay. Your QR code appears in “My booking” after staff confirm your payment.
              </p>
            </form>
          )}

          {phase === 'payment' && result && (
            <div className="animate-step-in">
              <PaymentStep
                reservationId={result.reservation_id}
                downpayment={result.downpayment}
                expiresAt={result.hold_expires_at}
                onUploaded={() => setPaid(true)}
              />
            </div>
          )}

          {phase === 'done' && result && (
            <div className="animate-step-in">
              <span className="mb-6 grid h-16 w-16 animate-pop-in place-items-center rounded-full bg-[#dfe9d7] text-green">
                <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="m5 12 4 4L19 6" pathLength={1} className="draw-check" />
                </svg>
              </span>
              <h3 className="text-[22px] font-bold tracking-[-.02em] text-forest">Payment proof received{firstName ? `, ${firstName}` : ''}</h3>
              <p className="mt-2 max-w-[460px] text-[14px] leading-[1.7] text-[#687870]">
                Our staff will review your payment and confirm your reservation. Once it is confirmed, your QR code appears in “My booking”.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-[18px] bg-[#eef2ed] p-5">
                <div>
                  <small className="text-[10px] font-bold uppercase tracking-[.15em] text-[#7e8883]">Reservation reference</small>
                  <strong className="mt-1 block text-[26px] tracking-[.08em] text-forest">{result.reference}</strong>
                  <span className="mt-1 flex items-center gap-1.5 text-[12px] text-[#9a642e]">
                    <Icon name="clock" size={14} /> Status: For verification
                  </span>
                </div>
                <button
                  type="button"
                  onClick={copyReference}
                  className="min-h-11 rounded-[12px] border border-[#d3ddd3] bg-white px-4 text-[13px] font-bold text-[#466158] hover:bg-[#f4f7f3]"
                >
                  Copy reference
                </button>
              </div>
              <p className="mt-3 text-[12px] text-[#7a857f]">Save this reference. Use “My booking” at the top of the page to check your status anytime.</p>
              <button type="button" onClick={onClose} className={`${primaryBtn} mt-6 w-full min-[641px]:w-auto`}>
                Done
              </button>
            </div>
          )}
        </section>

        {/* RIGHT: reservation summary (on small screens it only shows after the reservation is made) */}
        <aside className={`bg-[#eef2ed] ${phase === 'details' ? 'max-[900px]:hidden' : ''}`}>
          <div className="px-9 pb-10 pt-10 min-[901px]:sticky min-[901px]:top-0 max-[640px]:px-5 max-[640px]:pb-8 max-[640px]:pt-7">
            <p className="text-[13px] font-bold uppercase tracking-[.2em] text-[#5f7a6b]">Reservation summary</p>
            <h3 className="mt-2 text-[28px] font-bold leading-[1.1] tracking-[-.03em] text-forest">Your riverside day</h3>
            {result && <p className="mt-2 text-[12px] font-bold tracking-[.08em] text-[#285444]">Reservation {result.reference}</p>}

            <div className="mt-6">{phase === 'details' ? renderCottages() : renderCottages()}</div>

            <div className="mt-6 border-t border-[#dbe4db] pt-5">{renderPriceRows()}</div>
            <div className="mt-5 border-t border-[#dbe4db] pt-5">{renderDue()}</div>

            {phase === 'details' && (
              <>
                {serverError && (
                  <p role="alert" className="mt-5 rounded-[12px] bg-[#fff1dc] px-4 py-3 text-[13px] font-semibold text-[#a6672f]">
                    {serverError}
                  </p>
                )}
                <button type="submit" form="booking-form" disabled={busy} className={`${primaryBtn} mt-6 w-full`}>
                  {busy ? 'Reserving…' : 'Continue to payment'} <Icon name="arrow" />
                </button>
                <p className="mt-4 text-center text-[13px] leading-[1.6] text-[#6b7b72]">
                  Your QR code is issued only after staff confirm your payment.
                </p>
              </>
            )}
          </div>
        </aside>

        {/* Phone and tablet: always-visible action bar */}
        {phase === 'details' && (
          <div className="sticky bottom-0 z-10 border-t border-[#dfe7df] bg-white px-5 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 shadow-[0_-8px_24px_rgba(27,56,44,.08)] min-[901px]:hidden">
            {priceOpen && <div className="mb-3 border-b border-[#e3ebe3] pb-3">{renderPriceRows()}</div>}
            {serverError && (
              <p role="alert" className="mb-3 rounded-[12px] bg-[#fff1dc] px-3 py-2.5 text-[13px] font-semibold text-[#a6672f]">
                {serverError}
              </p>
            )}
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setPriceOpen(!priceOpen)}
                aria-expanded={priceOpen}
                aria-label="Show price details"
                className="min-h-11 text-left"
              >
                <span className="block text-[12px] text-[#5f7066]">Due now · 30%</span>
                <span className="flex items-center gap-1.5 text-[24px] font-extrabold leading-tight text-forest">
                  {peso(downCents)}
                  <span className={`text-[#7e8c84] transition-transform ${priceOpen ? '-rotate-90' : 'rotate-90'}`}>
                    <Icon name="arrow" size={14} />
                  </span>
                </span>
              </button>
              <button type="submit" form="booking-form" disabled={busy} className={`${primaryBtn} min-w-[150px] px-5`}>
                {busy ? 'Reserving…' : 'Continue'} <Icon name="arrow" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}