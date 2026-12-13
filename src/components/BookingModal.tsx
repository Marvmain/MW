import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { formatVisitDate, todayInManila } from '../lib/dates'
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

const labelClass = 'mb-2 block text-[11px] font-bold text-[#465e54]'
const errClass = 'mt-1.5 text-[11px] font-semibold text-[#ae673c]'
const fieldClass = (invalid?: boolean) =>
  `h-12 w-full rounded-lg border bg-[#f4f7f3] px-4 text-[14px] text-forest outline-none transition-colors placeholder:text-[#a0aaa4] focus:border-[#30624d] focus:bg-white ${
    invalid ? 'border-[#d98b6a]' : 'border-[#e1e8e1]'
  }`

function StepBar({ step }: { step: 1 | 2 | 3 }) {
  const items = ['Guest details', 'Payment', 'Review']
  return (
    <ol className="mb-7 mt-6 flex items-center gap-4 max-[640px]:gap-2" aria-label="Progress">
      {items.map((label, i) => {
        const n = i + 1
        const done = n < step
        const current = n === step
        return (
          <li key={label} aria-current={current ? 'step' : undefined} className="flex items-center gap-2 text-[11px] font-semibold">
            <span className={`grid h-6 w-6 place-items-center rounded-full text-[10px] font-bold ${done || current ? 'bg-[#285444] text-white' : 'bg-[#e6ede6] text-[#8d9892]'}`}>
              {done ? <Icon name="check" size={13} /> : n}
            </span>
            <span className={current ? 'text-forest' : done ? 'text-[#285444]' : 'text-[#8d9892]'}>{label}</span>
            {i < items.length - 1 && <span className="ml-2 hidden h-px w-8 bg-[#d8d3ca] min-[641px]:block" aria-hidden="true" />}
          </li>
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
  const [errors, setErrors] = useState<Errors>({})
  const [serverError, setServerError] = useState('')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<ReservationResult | null>(null)
  const [paid, setPaid] = useState(false)

  const phase: Phase = !result ? 'details' : paid ? 'done' : 'payment'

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
  const readOnly = phase !== 'details'
  const title = phase === 'details' ? 'Guest details' : phase === 'payment' ? 'Payment' : 'Review'
  const subtitle =
    phase === 'details'
      ? 'No account needed. Your details are used only for this reservation.'
      : phase === 'payment'
        ? 'Your cottage is held. Send your 30% downpayment and upload the receipt to secure it.'
        : `Thank you, ${firstName}. Your payment proof is in.`

  const thumb = (c: Cottage, size: string) => {
    const url = imageUrl(c.image_path)
    return url ? (
      <img src={url} alt="" className={`${size} shrink-0 rounded-lg object-cover`} />
    ) : (
      <span className={`${size} grid shrink-0 place-items-center rounded-lg bg-[#e3eee4] text-[#789068]`}>
        <Icon name="leaf" size={18} />
      </span>
    )
  }

  const primaryBtn =
    'inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[#285444] px-6 text-[13px] font-bold text-white transition-colors hover:bg-[#214638] disabled:opacity-60'

  return (
    <div
      className="fixed inset-0 z-[100] grid animate-fade-in place-items-center bg-[rgba(11,30,23,.72)] p-3 min-[641px]:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-title"
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className="relative grid max-h-[94vh] w-[min(1060px,100%)] animate-modal-in grid-cols-[1.3fr_.8fr] overflow-y-auto rounded-[20px] bg-white shadow-[0_30px_80px_rgba(0,0,0,.28)] outline-none max-[900px]:grid-cols-1"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-4 top-4 z-20 grid h-10 w-10 place-items-center rounded-full bg-white text-[#546a61] shadow-[0_2px_10px_rgba(0,0,0,.12)] hover:bg-[#f4f7f3]"
        >
          <Icon name="close" />
        </button>

        {/* LEFT: steps */}
        <section className="p-8 min-[901px]:p-10 max-[640px]:px-5 max-[640px]:py-7">
          <span className="mb-3 block text-[10px] font-bold uppercase tracking-[.18em] text-sage">
            {phase === 'done' ? 'Reservation received' : 'Complete your reservation'}
          </span>
          <h2 id="booking-title" className="text-[34px] font-bold leading-[1.1] tracking-[-.035em] text-forest max-[640px]:text-[28px]">
            {title}
          </h2>
          <p className="mt-2 max-w-[460px] text-[13px] leading-[1.6] text-[#728078]">{subtitle}</p>
          <StepBar step={phase === 'details' ? 1 : phase === 'payment' ? 2 : 3} />

          {phase === 'details' && (
            <form id="booking-form" onSubmit={submit} noValidate className="animate-step-in">
              <div className="grid grid-cols-2 gap-x-5 gap-y-5 max-[640px]:grid-cols-1">
                <div>
                  <label htmlFor="bk-name" className={labelClass}>Full name</label>
                  <input
                    id="bk-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    autoComplete="name"
                    maxLength={100}
                    placeholder="Maria Santos"
                    aria-invalid={!!errors.name}
                    className={fieldClass(!!errors.name)}
                  />
                  {errors.name && <p className={errClass}>{errors.name}</p>}
                </div>
                <div>
                  <label htmlFor="bk-phone" className={labelClass}>Mobile number</label>
                  <input
                    id="bk-phone"
                    value={phone}
                    onChange={(e) => setPhone(formatMobile(e.target.value))}
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="0917 123 4567"
                    aria-invalid={!!errors.phone}
                    className={fieldClass(!!errors.phone)}
                  />
                  {errors.phone && <p className={errClass}>{errors.phone}</p>}
                </div>
                <div>
                  <span className={labelClass}>Visit date</span>
                  <div className="flex h-12 items-center justify-between rounded-lg border border-[#e1e8e1] bg-[#eef2ed] px-4 text-[14px] font-semibold text-forest">
                    <span>Today · {formatVisitDate(todayInManila())}</span>
                    <Icon name="calendar" size={16} />
                  </div>
                </div>
                <div>
                  <span className={labelClass}>Number of guests</span>
                  <div className="flex h-12 items-center">
                    <Stepper value={guests} onChange={setGuests} min={1} max={50} label="guests" />
                  </div>
                </div>
              </div>

              {activities.length > 0 && (
                <div className="mt-7">
                  <span className={labelClass}>Optional activities</span>
                  <div className="grid gap-2">
                    {activities.map((a) => {
                      const on = a.id in pickedActs
                      const note = [a.price_note, a.stock !== null ? 'Limited stock' : null].filter(Boolean).join('; ')
                      return (
                        <div
                          key={a.id}
                          className={`flex flex-wrap items-center gap-3 rounded-lg border p-3 transition-colors ${on ? 'border-[#285444] bg-[#f4f9f3]' : 'border-[#e1e8e1] bg-white'}`}
                        >
                          <input
                            type="checkbox"
                            checked={on}
                            onChange={() => toggleActivity(a)}
                            aria-label={`Add ${a.name}`}
                            className="h-4 w-4 shrink-0 accent-[#285444]"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-[13px] font-semibold text-forest">
                              {a.name}
                              {a.option ? ` · ${a.option}` : ''}
                            </p>
                            {note && <p className="text-[11px] text-[#8a958f]">{note}</p>}
                          </div>
                          <span className="text-[12px] font-bold text-forest">{a.price === 0 ? 'Free' : peso(Math.round(a.price * 100))}</span>
                          {on && (
                            <Stepper
                              value={pickedActs[a.id]}
                              onChange={(n) => setPickedActs((p) => ({ ...p, [a.id]: n }))}
                              min={1}
                              max={50}
                              label={`${a.name} quantity`}
                            />
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              <div className="mt-7 rounded-xl bg-[#eff3ee] p-5">
                <p className="text-[10px] font-bold uppercase tracking-[.16em] text-sage">What happens next</p>
                <ol className="mt-3 grid gap-2.5 text-[12px] leading-[1.5] text-[#465e54]">
                  {[
                    'We hold your cottage while you pay.',
                    'Pay the 30% downpayment and upload your receipt.',
                    'Staff confirm it, and your QR code appears in “My booking”.',
                  ].map((text, i) => (
                    <li key={text} className="flex gap-3">
                      <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#dfe9d7] text-[10px] font-bold text-[#285444]">{i + 1}</span>
                      {text}
                    </li>
                  ))}
                </ol>
              </div>

              <div className="mt-6 flex items-start gap-3 text-[#285444]">
                <Icon name="lock" size={16} />
                <p className="text-[11px] leading-[1.6] text-[#728078]">
                  <strong className="block text-[12px] text-forest">Your information is secure</strong>
                  We only use your details to manage your reservation.
                </p>
              </div>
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
              <h3 className="text-[22px] font-bold tracking-[-.02em] text-forest">Payment proof received</h3>
              <p className="mt-2 max-w-[460px] text-[13px] leading-[1.7] text-[#687870]">
                Our staff will review your payment and confirm your reservation. Once it is confirmed, your QR code appears in “My booking”.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#eff3ee] p-5">
                <div>
                  <small className="text-[9px] font-bold uppercase tracking-[.15em] text-[#7e8883]">Reservation reference</small>
                  <strong className="mt-1 block text-[24px] tracking-[.08em] text-forest">{result.reference}</strong>
                  <span className="mt-1 flex items-center gap-1.5 text-[11px] text-[#9a642e]">
                    <Icon name="clock" size={14} /> Status: For verification
                  </span>
                </div>
                <button
                  type="button"
                  onClick={copyReference}
                  className="rounded-lg border border-[#d3ddd3] bg-white px-4 py-2 text-[12px] font-bold text-[#466158] hover:bg-[#f4f7f3]"
                >
                  Copy reference
                </button>
              </div>
              <p className="mt-3 text-[11px] text-[#7a857f]">Save this reference. Use “My booking” at the top of the page to check your status anytime.</p>
              <button type="button" onClick={onClose} className={`${primaryBtn} mt-6 w-full min-[641px]:w-auto`}>
                Done
              </button>
            </div>
          )}
        </section>

        {/* RIGHT: reservation summary */}
        <aside className="bg-[#eff3ee]">
          <div className="p-8 min-[901px]:sticky min-[901px]:top-0 min-[901px]:p-10 max-[640px]:px-5 max-[640px]:py-7">
            <span className="mb-3 block text-[10px] font-bold uppercase tracking-[.18em] text-sage">Reservation summary</span>
            <h3 className="text-[26px] font-bold leading-[1.15] tracking-[-.03em] text-forest">Your riverside day</h3>
            {result && (
              <p className="mt-2 text-[11px] font-bold tracking-[.06em] text-[#285444]">Reservation {result.reference}</p>
            )}

            <ul className="mt-5 grid gap-3">
              {chosen.map((c) => {
                const slot = slotById.get(c.id)
                return (
                  <li key={c.id} className="group relative rounded-xl bg-white p-3 shadow-[0_1px_2px_rgba(27,56,44,.06)]">
                    <div className="flex gap-3">
                      {thumb(c, 'h-14 w-14')}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14px] font-bold text-forest">{c.name}</p>
                        <p className="truncate text-[11px] text-[#728078]">
                          {[c.option, c.price_note].filter(Boolean).join(' · ')}
                        </p>
                        <p className="mt-1 text-[12px] font-bold text-forest">{peso(Math.round(c.price * 100))}</p>
                      </div>
                      {readOnly ? (
                        <span className="text-[12px] font-bold text-forest">× {pickedCottages[c.id]}</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => removeCottage(c.id)}
                          aria-label={`Remove ${c.name}`}
                          className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full text-[#8d9892] opacity-100 transition-opacity hover:bg-[#f4f7f3] hover:text-[#ae673c] focus-visible:opacity-100 min-[901px]:opacity-0 min-[901px]:group-hover:opacity-100 min-[901px]:group-focus-within:opacity-100"
                        >
                          <Icon name="close" size={14} />
                        </button>
                      )}
                    </div>
                    {!readOnly && (
                      <div className="mt-3 flex items-center justify-between gap-3">
                        <span className="text-[11px] text-[#728078]">{slot && c.units > 1 ? `${slot.remaining} left today` : 'Quantity'}</span>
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
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>

            {errors.cottages && <p role="alert" className={errClass}>{errors.cottages}</p>}

            {!readOnly && addable.length > 0 && (
              <div className="mt-3">
                <button
                  type="button"
                  onClick={() => setAddOpen(!addOpen)}
                  aria-expanded={addOpen}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[#b9c8be] bg-white/60 py-3 text-[12px] font-bold text-[#285444] transition-colors hover:bg-white"
                >
                  <span className="grid h-5 w-5 place-items-center rounded-full bg-[#dfe9d7]">
                    <Icon name="plus" size={13} />
                  </span>
                  Add another cottage
                </button>
                {addOpen && (
                  <ul className="mt-2 grid gap-2">
                    {addable.map((c) => {
                      const full = isFull(c)
                      const slot = slotById.get(c.id)
                      return (
                        <li key={c.id} className={`flex items-center gap-3 rounded-xl bg-white p-2.5 ${full ? 'opacity-55' : ''}`}>
                          {thumb(c, 'h-10 w-10')}
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[12px] font-bold text-forest">
                              {c.name}
                              {c.option ? ` · ${c.option}` : ''}
                            </p>
                            <p className="text-[11px] text-[#728078]">
                              {peso(Math.round(c.price * 100))} · {full ? 'Fully booked' : slot && c.units > 1 ? `${slot.remaining} left` : 'Available'}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={full}
                            onClick={() => addCottage(c)}
                            className="rounded-lg bg-[#285444] px-3 py-1.5 text-[11px] font-bold text-white disabled:opacity-40"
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

            <div className="mt-5 grid gap-2.5 border-t border-[#dbe4db] pt-4 text-[12px]">
              <div className="flex justify-between">
                <span className="text-[#728078]">Cottages</span>
                <strong className="text-forest">{peso(cottageCents)}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#728078]">Activities</span>
                {chosenActs.length > 0 ? <strong className="text-forest">{peso(actsCents)}</strong> : <span className="text-[#8a958f]">Not selected</span>}
              </div>
              {chosenActs.map((a) => (
                <div key={a.id} className="flex justify-between pl-3 text-[11px] text-[#728078]">
                  <span>
                    {a.name}
                    {a.option ? ` · ${a.option}` : ''} × {pickedActs[a.id]}
                  </span>
                  <span>{a.price === 0 ? 'Free' : peso(Math.round(a.price * 100) * pickedActs[a.id])}</span>
                </div>
              ))}
              <div className="flex justify-between border-t border-[#dbe4db] pt-2.5">
                <span className="text-[#728078]">Total</span>
                <strong className="text-forest">{peso(totalCents)}</strong>
              </div>
            </div>

            <div className="mt-4 flex items-end justify-between gap-3 border-t border-[#dbe4db] pt-4">
              <div>
                <p className="text-[11px] text-[#728078]">Due now</p>
                <p className="text-[12px] font-bold text-forest">30% downpayment</p>
              </div>
              <strong className="text-[32px] font-extrabold leading-none tracking-[-.03em] text-forest">{peso(downCents)}</strong>
            </div>
            <p className="mt-1.5 text-right text-[11px] text-[#728078]">Balance on arrival: {peso(balanceCents)}</p>

            {phase === 'details' && (
              <>
                {serverError && (
                  <p role="alert" className="mt-4 rounded-lg bg-[#fff1dc] px-3 py-2.5 text-[12px] font-semibold text-[#a6672f]">
                    {serverError}
                  </p>
                )}
                <button type="submit" form="booking-form" disabled={busy} className={`${primaryBtn} mt-5 w-full max-[900px]:hidden`}>
                  {busy ? 'Reserving…' : 'Continue to payment'} <Icon name="arrow" />
                </button>
                <p className="mt-3 text-center text-[11px] leading-[1.6] text-[#728078]">
                  Your cottage is held while you pay. Your QR code is issued only after staff confirms your payment.
                </p>
              </>
            )}
          </div>
        </aside>

        {/* Phone: always-visible action bar */}
        {phase === 'details' && (
          <div className="sticky bottom-0 z-10 flex flex-col gap-2 border-t border-[#e1e8e1] bg-white px-5 py-3 min-[901px]:hidden">
            {serverError && (
              <p role="alert" className="rounded-lg bg-[#fff1dc] px-3 py-2 text-[12px] font-semibold text-[#a6672f]">
                {serverError}
              </p>
            )}
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[10px] text-[#728078]">Due now (30%)</p>
                <p className="text-[20px] font-extrabold leading-tight text-forest">{peso(downCents)}</p>
              </div>
              <button type="submit" form="booking-form" disabled={busy} className={primaryBtn}>
                {busy ? 'Reserving…' : 'Continue'} <Icon name="arrow" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}