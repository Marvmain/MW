import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { peso } from '../../lib/money'
import { useReservationChanges } from '../../lib/useReservationChanges'
import Icon, { type IconName } from '../../components/Icon'
import type { DashboardData } from '../../types'
import type { AdminTab } from './AdminLayout'

const money = (n: number) => peso(Math.round(n * 100))

function compact(n: number) {
  if (n >= 10000) return `₱${Math.round(n / 1000)}k`
  if (n >= 1000) return `₱${(n / 1000).toFixed(1)}k`
  return `₱${Math.round(n)}`
}

function dayLabel(iso: string) {
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-PH', { weekday: 'short' })
}

function Stat({
  icon,
  label,
  value,
  note,
  tag = 'Today',
  urgent,
  onClick,
}: {
  icon: IconName
  label: string
  value: string
  note: string
  tag?: string
  urgent?: boolean
  onClick?: () => void
}) {
  const body = (
    <>
      <div className="flex items-center justify-between">
        <span className="grid h-8 w-8 place-items-center rounded-full bg-[#e8efe8] text-[#315e4b]">
          <Icon name={icon} />
        </span>
        <small className="text-[8px] text-[#9ba49f]">{tag}</small>
      </div>
      <p className="mb-1 mt-3.5 text-[10px] text-[#6f7d76]">{label}</p>
      <strong className="block text-[27px] font-extrabold tracking-[-.025em] text-[#1f4034]">{value}</strong>
      <small className={`mt-1 block text-[10px] ${urgent ? 'font-semibold text-[#ae673c]' : 'text-[#63806f]'}`}>{note}</small>
    </>
  )
  const cls = 'min-w-0 border border-[#dfe4df] bg-white p-[17px] text-left'
  return onClick ? (
    <button type="button" onClick={onClick} className={`${cls} transition-colors hover:border-[#b9c8be]`}>
      {body}
    </button>
  ) : (
    <div className={cls}>{body}</div>
  )
}

function Bars({ items, format }: { items: { label: string; value: number }[]; format: (v: number) => string }) {
  const max = Math.max(1, ...items.map((i) => i.value))
  return (
    <div className="flex items-end gap-2">
      {items.map((i) => (
        <div key={i.label} className="flex flex-1 flex-col items-center justify-end gap-1.5">
          <span className="h-3 text-[9px] font-semibold text-[#607069]">{i.value > 0 ? format(i.value) : ''}</span>
          <div className="flex h-[100px] w-full items-end justify-center">
            <div
              className="w-full max-w-[34px] rounded-t bg-[#285444] transition-[height] duration-500"
              style={{ height: `${Math.max(2, (i.value / max) * 100)}px` }}
              title={`${i.label}: ${format(i.value)}`}
            />
          </div>
          <span className="text-[9px] text-[#8d9892]">{i.label}</span>
        </div>
      ))}
    </div>
  )
}

export default function DashboardAdmin({ onNavigate }: { onNavigate: (tab: AdminTab) => void }) {
  const [data, setData] = useState<DashboardData | null>(null)
  const [error, setError] = useState('')
  const [updated, setUpdated] = useState<Date | null>(null)

  const load = useCallback(async () => {
    const { data: res, error: rpcError } = await supabase.rpc('staff_dashboard')
    if (rpcError) {
      setError('Could not load the overview. ' + rpcError.message)
      return
    }
    setError('')
    setData(res as DashboardData)
    setUpdated(new Date())
  }, [])

  useEffect(() => {
    const initialLoad = window.setTimeout(() => void load(), 0)
    const timer = window.setInterval(() => void load(), 60000)
    return () => {
      window.clearTimeout(initialLoad)
      window.clearInterval(timer)
    }
  }, [load])

  useReservationChanges(true, () => void load(), 'dashboard-live')

  const panel = 'border border-[#dfe4df] bg-white'
  const panelHead = 'border-b border-[#e4e8e4] px-5 py-4'

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="mb-3 block text-[10px] font-bold uppercase tracking-[.18em] text-sage">Resort dashboard</span>
          <h1 className="text-[32px] font-bold leading-tight tracking-[-.03em] text-[#1d3c31]">Overview</h1>
          <p className="mt-2 text-[12px] text-[#849089]">
            {data
              ? new Date(data.today.date + 'T00:00:00').toLocaleDateString('en-PH', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
              : 'Today at the resort'}
            {updated && ` · updated ${updated.toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit' })}`}
          </p>
        </div>
        <button
          onClick={() => void load()}
          className="h-[33px] rounded-[3px] border border-[#d7ddd8] bg-white px-3 text-[11px] font-bold text-[#466158] hover:bg-[#f4f6f3]"
        >
          Refresh
        </button>
      </div>

      {error && <p className="mb-4 border border-[#e8c9b8] bg-[#fff1dc] px-4 py-3 text-[12px] text-[#a6672f]">{error}</p>}

      {!data && !error && (
        <div className="grid grid-cols-4 gap-[15px] max-[900px]:grid-cols-2" aria-busy="true" aria-label="Loading overview">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-[130px] animate-pulse border border-[#dfe4df] bg-white" />
          ))}
        </div>
      )}

      {data && (
        <>
          <div className="grid grid-cols-4 gap-[15px] max-[900px]:grid-cols-2">
            <Stat
              icon="calendar"
              label="Bookings today"
              value={String(data.today.bookings)}
              note={`${data.today.pending_proof} waiting for proof`}
            />
            <Stat
              icon="wallet"
              label="Needs verification"
              value={String(data.attention.for_verification)}
              note={data.attention.for_verification > 0 ? 'Review the payment proofs' : 'All caught up'}
              tag="All dates"
              urgent={data.attention.for_verification > 0}
              onClick={() => onNavigate('reservations')}
            />
            <Stat
              icon="scan"
              label="Checked in"
              value={`${data.today.checked_in} / ${data.today.confirmed + data.today.checked_in}`}
              note={`${data.today.confirmed} still expected`}
              onClick={() => onNavigate('checkin')}
            />
            <Stat
              icon="receipt"
              label="Verified downpayments"
              value={money(data.today.downpayments)}
              note={`of ${money(data.today.total_value)} total booked`}
            />
          </div>

          <div className="mt-[15px] grid grid-cols-3 gap-[15px] max-[900px]:grid-cols-1">
            <Stat
              icon="users"
              label="Expected guests"
              value={String(data.today.guests)}
              note="confirmed and checked in"
            />
            <Stat
              icon="wallet"
              label="Balance due on arrival"
              value={money(data.today.balance_due)}
              note="to collect at the gate"
            />
            <Stat
              icon="close"
              label="Cancelled / expired"
              value={String(data.today.cancelled + data.today.expired)}
              note={`${data.today.cancelled} cancelled · ${data.today.expired} expired`}
            />
          </div>

          {(data.attention.expiring_soon > 0 || data.attention.no_shows_7d > 0) && (
            <div className="mt-[15px] grid gap-2">
              {data.attention.expiring_soon > 0 && (
                <p className="border border-[#ecd2a8] bg-[#fff4e0] px-4 py-3 text-[12px] font-semibold text-[#a6672f]">
                  {data.attention.expiring_soon} unpaid {data.attention.expiring_soon === 1 ? 'reservation expires' : 'reservations expire'} within 30 minutes.
                </p>
              )}
              {data.attention.no_shows_7d > 0 && (
                <p className="border border-[#ecd2a8] bg-[#fff4e0] px-4 py-3 text-[12px] font-semibold text-[#a6672f]">
                  {data.attention.no_shows_7d} confirmed {data.attention.no_shows_7d === 1 ? 'reservation' : 'reservations'} in the last 7 days never checked in (no-shows).
                </p>
              )}
            </div>
          )}

          <div className="mt-[18px] grid grid-cols-[1.1fr_.9fr] gap-[18px] max-[900px]:grid-cols-1">
            <section className={panel}>
              <div className={panelHead}>
                <h2 className="text-[14px] font-bold text-[#263f36]">Cottage occupancy today</h2>
                <p className="mt-1 text-[10px] text-[#87928c]">Units booked out of units available</p>
              </div>
              <div className="grid gap-4 p-5">
                {data.occupancy.length === 0 && <p className="text-[12px] text-[#849089]">No visible cottages yet.</p>}
                {data.occupancy.map((c) => {
                  const pct = c.units > 0 ? Math.min(100, (c.booked / c.units) * 100) : 0
                  const full = c.booked >= c.units
                  return (
                    <div key={c.cottage_id}>
                      <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[12px]">
                        <strong className="text-[#263f36]">
                          {c.name}
                          {c.option ? ` · ${c.option}` : ''}
                        </strong>
                        <span className={full ? 'font-bold text-[#a6672f]' : 'text-[#607069]'}>
                          {c.booked} of {c.units} {full ? '· full' : ''}
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-[#e8efe8]" role="img" aria-label={`${c.booked} of ${c.units} booked`}>
                        <div
                          className={`h-full rounded-full transition-[width] duration-500 ${full ? 'bg-[#c99151]' : 'bg-[#285444]'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            </section>

            <section className={panel}>
              <div className={panelHead}>
                <h2 className="text-[14px] font-bold text-[#263f36]">Activities booked today</h2>
                <p className="mt-1 text-[10px] text-[#87928c]">Quantity across all active reservations</p>
              </div>
              <div className="p-5">
                {data.activities.length === 0 ? (
                  <p className="text-[12px] text-[#849089]">No activities booked yet today.</p>
                ) : (
                  <ul className="divide-y divide-[#edf0ed]">
                    {data.activities.map((a) => (
                      <li key={a.name + (a.option ?? '')} className="flex justify-between gap-3 py-2.5 text-[12px] text-[#465e54]">
                        <span>
                          {a.name}
                          {a.option ? ` · ${a.option}` : ''}
                        </span>
                        <strong className="text-[#263f36]">× {a.quantity}</strong>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          </div>

          <div className="mt-[18px] grid grid-cols-2 gap-[18px] max-[900px]:grid-cols-1">
            <section className={panel}>
              <div className={panelHead}>
                <h2 className="text-[14px] font-bold text-[#263f36]">Bookings, last 7 days</h2>
                <p className="mt-1 text-[10px] text-[#87928c]">Active reservations per visit date</p>
              </div>
              <div className="p-5">
                <Bars items={data.days.map((d) => ({ label: dayLabel(d.date), value: d.bookings }))} format={(v) => String(v)} />
              </div>
            </section>
            <section className={panel}>
              <div className={panelHead}>
                <h2 className="text-[14px] font-bold text-[#263f36]">Verified downpayments, last 7 days</h2>
                <p className="mt-1 text-[10px] text-[#87928c]">Confirmed and checked-in reservations</p>
              </div>
              <div className="p-5">
                <Bars items={data.days.map((d) => ({ label: dayLabel(d.date), value: d.downpayments }))} format={compact} />
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  )
}