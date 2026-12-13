import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { formatClock } from '../../lib/dates'
import { useFeedback } from '../../components/Feedback'
import type { PaymentMethod, ResortSettings } from '../../types'
import PaymentMethodForm from './PaymentMethodForm'
import { imageUrl } from '../../lib/images'

function humanMinutes(total: number) {
  if (!Number.isFinite(total) || total <= 0) return ''
  const h = Math.floor(total / 60)
  const m = total % 60
  return [h ? `${h} hour${h === 1 ? '' : 's'}` : '', m ? `${m} minute${m === 1 ? '' : 's'}` : ''].filter(Boolean).join(' ')
}

export default function SettingsAdmin() {
  const { toast, confirm } = useFeedback()

  const [loaded, setLoaded] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [open, setOpen] = useState(true)
  const [cutoff, setCutoff] = useState('23:59')
  const [hold, setHold] = useState('120')
  const [rulesError, setRulesError] = useState('')
  const [saving, setSaving] = useState(false)

  const [methods, setMethods] = useState<PaymentMethod[]>([])
  const [methodsError, setMethodsError] = useState('')
  const [form, setForm] = useState<{ method: PaymentMethod | null } | null>(null)

  const loadSettings = useCallback(async () => {
    const { data, error } = await supabase
      .from('resort_settings')
      .select('bookings_open, booking_cutoff, hold_minutes')
      .maybeSingle()
    if (error || !data) {
      setLoadError('Could not load the settings. ' + (error?.message ?? 'No settings row found.'))
      return
    }
    const s = data as ResortSettings
    setLoadError('')
    setOpen(s.bookings_open)
    setCutoff(s.booking_cutoff.slice(0, 5))
    setHold(String(s.hold_minutes))
    setLoaded(true)
  }, [])

  const loadMethods = useCallback(async () => {
    const { data, error } = await supabase.from('payment_methods').select('*').order('sort_order').order('created_at')
    if (error) setMethodsError('Could not load payment methods. ' + error.message)
    else {
      setMethodsError('')
      setMethods(data as PaymentMethod[])
    }
  }, [])

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadSettings()
      void loadMethods()
    }, 0)

    return () => window.clearTimeout(timeoutId)
  }, [loadSettings, loadMethods])

  async function saveRules(e: React.FormEvent) {
    e.preventDefault()
    setRulesError('')
    const minutes = Number(hold)
    if (!/^\d{2}:\d{2}$/.test(cutoff)) return setRulesError('Choose the time when bookings stop.')
    if (!Number.isInteger(minutes) || minutes < 15 || minutes > 1440) {
      return setRulesError('The hold time must be a whole number of minutes from 15 to 1440.')
    }
    setSaving(true)
    const { data, error } = await supabase
      .from('resort_settings')
      .update({ bookings_open: open, booking_cutoff: cutoff, hold_minutes: minutes })
      .eq('id', true)
      .select('id')
    setSaving(false)
    if (error) return setRulesError('Could not save. ' + error.message)
    if (!data || data.length === 0) return setRulesError('Could not save. Please sign in again and try once more.')
    toast('Booking rules saved.')
  }

  async function toggleMethod(m: PaymentMethod) {
    const { error } = await supabase.from('payment_methods').update({ is_active: !m.is_active }).eq('id', m.id)
    if (error) return toast('Could not update. ' + error.message, 'error')
    toast(m.is_active ? `${m.label} is now hidden from guests.` : `${m.label} is now shown to guests.`)
    void loadMethods()
  }

  async function deleteMethod(m: PaymentMethod) {
    const ok = await confirm({
      title: 'Delete this payment method?',
      message: `${m.label} (${m.account_number}) will be removed. Guests will no longer see it. If you only want to pause it, hide it instead.`,
      confirmLabel: 'Delete',
      danger: true,
    })
    if (!ok) return
    const { error } = await supabase.from('payment_methods').delete().eq('id', m.id)
    if (error) return toast('Could not delete. ' + error.message, 'error')
    toast(`${m.label} was deleted.`)
    void loadMethods()
  }

  const nextOrder = methods.reduce((max, m) => Math.max(max, m.sort_order), 0) + 1
  const panel = 'border border-[#dfe4df] bg-white'
  const panelHead = 'border-b border-[#e4e8e4] px-5 py-4'
  const inputClass = 'h-[43px] border border-[#d8d5cc] bg-white px-3 text-[13px] text-forest outline-none focus:border-[#30624d]'
  const labelClass = 'flex flex-col gap-[7px] text-[11px] font-bold text-[#465e54]'
  const smallBtn = 'h-[33px] rounded-[3px] border border-[#d7ddd8] bg-white px-3 text-[11px] font-bold text-[#466158] hover:bg-[#f4f6f3]'

  return (
    <div className="mx-auto max-w-[760px]">
      <span className="mb-3 block text-[10px] font-bold uppercase tracking-[.18em] text-sage">Resort settings</span>
      <h1 className="text-[32px] font-bold leading-tight tracking-[-.03em] text-[#1d3c31]">Settings</h1>
      <p className="mb-6 mt-2 text-[12px] text-[#849089]">Control when guests can book and how they pay. Times are in Philippine time.</p>

      <section className={`${panel} mb-6`}>
        <div className={panelHead}>
          <h2 className="text-[15px] font-bold text-[#263f36]">Booking rules</h2>
          <p className="mt-1 text-[10px] text-[#87928c]">These apply to new reservations right away.</p>
        </div>
        {loadError ? (
          <p className="m-5 border border-[#e8c9b8] bg-[#fff1dc] px-4 py-3 text-[12px] text-[#a6672f]">{loadError}</p>
        ) : !loaded ? (
          <div className="m-5 h-32 animate-pulse bg-[#eef2ee]" aria-busy="true" />
        ) : (
          <form onSubmit={saveRules} className="grid gap-5 p-5" noValidate>
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-[13px] font-bold text-[#263f36]">Accept bookings today</p>
                <p className="mt-1 text-[11px] text-[#728078]">
                  {open ? 'Guests can book until the closing time.' : 'Bookings are paused. Guests see that bookings are closed.'}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={open}
                aria-label="Accept bookings today"
                onClick={() => setOpen(!open)}
                className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${open ? 'bg-[#285444]' : 'bg-[#c9d1cb]'}`}
              >
                <span className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${open ? 'translate-x-5' : ''}`} />
              </button>
            </div>

            <label className={labelClass}>
              Stop taking bookings at
              <input type="time" value={cutoff} onChange={(e) => setCutoff(e.target.value)} className={`${inputClass} max-w-[200px]`} />
              <span className="text-[11px] font-normal text-[#728078]">
                {/^\d{2}:\d{2}$/.test(cutoff) && cutoff !== '23:59'
                  ? `Guests can book until ${formatClock(cutoff)}. After that they see that bookings are closed.`
                  : 'No early closing time. Bookings stay open until the end of the day.'}
              </span>
            </label>

            <label className={labelClass}>
              Hold unpaid reservations for (minutes)
              <input
                type="number"
                min={15}
                max={1440}
                step={5}
                value={hold}
                onChange={(e) => setHold(e.target.value)}
                className={`${inputClass} max-w-[200px]`}
              />
              <span className="text-[11px] font-normal text-[#728078]">
                {humanMinutes(Number(hold)) ? `Guests get ${humanMinutes(Number(hold))} to pay and upload the proof. ` : ''}
                The same time is given again when you reject a proof.
              </span>
            </label>

            {rulesError && <p role="alert" className="text-[12px] font-semibold text-[#ae673c]">{rulesError}</p>}
            <div>
              <button type="submit" disabled={saving} className="min-h-11 rounded-[3px] bg-green px-[22px] text-[13px] font-bold text-white hover:brightness-105 disabled:opacity-60">
                {saving ? 'Saving…' : 'Save booking rules'}
              </button>
            </div>
          </form>
        )}
      </section>

      <section className={panel}>
        <div className={`${panelHead} flex flex-wrap items-center justify-between gap-3`}>
          <div>
            <h2 className="text-[15px] font-bold text-[#263f36]">Payment methods</h2>
            <p className="mt-1 text-[10px] text-[#87928c]">Shown to guests when they send the 30% downpayment.</p>
          </div>
          <button
            onClick={() => setForm({ method: null })}
            className="min-h-10 rounded-[3px] bg-green px-4 text-[12px] font-bold text-white hover:brightness-105"
          >
            + Add payment method
          </button>
        </div>

        {methodsError && <p className="m-5 border border-[#e8c9b8] bg-[#fff1dc] px-4 py-3 text-[12px] text-[#a6672f]">{methodsError}</p>}
        {!methodsError && methods.length === 0 && (
          <p className="px-5 py-8 text-center text-[13px] text-[#849089]">
            No payment methods yet. Guests will see “Payment details are not available right now” until you add one.
          </p>
        )}

        <ul className="divide-y divide-[#edf0ed]">
          {methods.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
              {m.qr_image_path && imageUrl(m.qr_image_path) && (
                <img
                  src={imageUrl(m.qr_image_path)!}
                  alt={`${m.label} QR`}
                  className="h-14 w-14 shrink-0 rounded-md border border-[#dfe4df] bg-white object-contain p-1"
                />
              )}
              <div className="min-w-[200px] flex-1">
                <div className="flex items-center gap-2">
                  <strong className="text-[14px] text-[#263f36]">{m.label}</strong>
                  <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${m.is_active ? 'bg-[#e3eee4] text-[#2f694d]' : 'bg-[#eceeed] text-[#6f7d76]'}`}>
                    {m.is_active ? 'Visible' : 'Hidden'}
                  </span>
                </div>
                <p className="mt-1 text-[12px] text-[#728078]">{m.account_name}</p>
                <p className="text-[13px] font-semibold tracking-[.03em] text-[#263f36]">{m.account_number}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button onClick={() => setForm({ method: m })} className={smallBtn}>Edit</button>
                <button onClick={() => void toggleMethod(m)} className={smallBtn}>{m.is_active ? 'Hide' : 'Show'}</button>
                <button onClick={() => void deleteMethod(m)} className={`${smallBtn} !text-[#ae673c]`}>Delete</button>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {form && (
        <PaymentMethodForm
          method={form.method}
          nextOrder={nextOrder}
          onClose={() => setForm(null)}
          onSaved={() => {
            setForm(null)
            toast('Payment method saved.')
            void loadMethods()
          }}
        />
      )}
    </div>
  )
}