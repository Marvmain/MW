import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { formatVisitDate, todayInManila } from '../../lib/dates'
import { peso } from '../../lib/money'
import { useReservationChanges } from '../../lib/useReservationChanges'
import QrScanner from '../../components/QrScanner'
import Icon from '../../components/Icon'
import type { CheckInResult } from '../../types'

function timeOf(iso: string) {
  return new Date(iso).toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Manila' })
}

const VIEW: Record<CheckInResult['result'], { title: string; box: string; hint: (r: CheckInResult) => string }> = {
  ok: {
    title: 'Checked in',
    box: 'border-[#9bc28a] bg-[#e8f1e4] text-[#2f694d]',
    hint: () => 'Welcome the guests, and collect the balance below.',
  },
  already_checked_in: {
    title: 'Already checked in',
    box: 'border-[#ecd2a8] bg-[#fff4e0] text-[#a6672f]',
    hint: (r) => (r.checked_in_at ? `This reservation was checked in at ${timeOf(r.checked_in_at)}.` : 'This reservation was already checked in.'),
  },
  not_confirmed: {
    title: 'Payment not verified yet',
    box: 'border-[#ecd2a8] bg-[#fff4e0] text-[#a6672f]',
    hint: () => 'Open Reservations and verify the payment proof first.',
  },
  cancelled: {
    title: 'Reservation cancelled',
    box: 'border-[#e0b9a3] bg-[#fdeee6] text-[#ae4f2a]',
    hint: () => 'This reservation can no longer be used.',
  },
  wrong_date: {
    title: 'Not for today',
    box: 'border-[#ecd2a8] bg-[#fff4e0] text-[#a6672f]',
    hint: (r) => `This reservation is for ${formatVisitDate(r.visit_date)}.`,
  },
}

export default function CheckInAdmin() {
  const [scanning, setScanning] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<CheckInResult | null>(null)
  const [manual, setManual] = useState('')
  const [stats, setStats] = useState({ expected: 0, checkedIn: 0 })

  const loadStats = useCallback(async () => {
    const today = todayInManila()
    const [expected, checkedIn] = await Promise.all([
      supabase.from('reservations').select('id', { count: 'exact', head: true }).eq('visit_date', today).eq('status', 'confirmed'),
      supabase.from('reservations').select('id', { count: 'exact', head: true }).eq('visit_date', today).eq('status', 'checked_in'),
    ])
    return { expected: expected.count ?? 0, checkedIn: checkedIn.count ?? 0 }
  }, [])

  useEffect(() => {
    let active = true

    void (async () => {
      const nextStats = await loadStats()
      if (active) setStats(nextStats)
    })()

    return () => {
      active = false
    }
  }, [loadStats])

  useReservationChanges(true, () => {
    void loadStats().then((nextStats) => setStats(nextStats))
  }, 'checkin-stats')

  const submitCode = useCallback(
    async (code: string) => {
      setScanning(false)
      setBusy(true)
      setError('')
      setResult(null)
      const { data, error: rpcError } = await supabase.rpc('staff_check_in', { p_code: code })
      setBusy(false)
      if (rpcError) {
        setError(rpcError.code === 'P0001' ? rpcError.message : 'Something went wrong. Please try again.')
        return
      }
      setResult(data as CheckInResult)
      void loadStats()
    },
    [loadStats],
  )

  function onScan(text: string) {
    if (!text.startsWith('MW:')) {
      setScanning(false)
      setResult(null)
      setError('This is not an MW Dumagat QR code.')
      return
    }
    void submitCode(text.slice(3))
  }

  function submitManual(e: React.FormEvent) {
    e.preventDefault()
    const code = manual.trim()
    if (!code) {
      setError('Please enter the reference number, like MW-3F9A1C.')
      return
    }
    void submitCode(code)
  }

  function scanNext() {
    setResult(null)
    setError('')
    setScanning(true)
  }

  const view = result ? VIEW[result.result] : null
  const primaryBtn =
    'inline-flex min-h-11 w-full items-center justify-center gap-[9px] rounded-[3px] bg-green px-[22px] text-[13px] font-bold text-white hover:brightness-105 disabled:opacity-60'

  return (
    <div className="mx-auto max-w-[640px]">
      <span className="mb-3 block text-[10px] font-bold uppercase tracking-[.18em] text-sage">At the gate</span>
      <h1 className="text-[32px] font-bold leading-tight tracking-[-.03em] text-[#1d3c31]">Check-in</h1>
      <p className="mb-6 mt-2 text-[12px] text-[#849089]">Scan the guest’s QR code, or enter the reference number.</p>

      <div className="mb-5 grid grid-cols-2 gap-3">
        <div className="border border-[#dfe4df] bg-white p-4">
          <small className="block text-[9px] font-bold uppercase tracking-[.1em] text-[#8d9892]">Expected today</small>
          <strong className="mt-1 block text-[26px] font-extrabold text-[#1f4034]">{stats.expected}</strong>
          <span className="text-[10px] text-[#8a958f]">confirmed, not yet arrived</span>
        </div>
        <div className="border border-[#dfe4df] bg-white p-4">
          <small className="block text-[9px] font-bold uppercase tracking-[.1em] text-[#8d9892]">Checked in today</small>
          <strong className="mt-1 block text-[26px] font-extrabold text-[#1f4034]">{stats.checkedIn}</strong>
          <span className="text-[10px] text-[#8a958f]">arrived</span>
        </div>
      </div>

      {scanning ? (
        <div>
          <QrScanner active={scanning} onScan={onScan} />
          <button
            type="button"
            onClick={() => setScanning(false)}
            className="mt-3 min-h-11 w-full rounded-[3px] border border-[#d7ddd8] bg-white text-[13px] font-bold text-[#466158]"
          >
            Stop scanner
          </button>
        </div>
      ) : (
        !result && (
          <button type="button" onClick={() => setScanning(true)} disabled={busy} className={primaryBtn}>
            <Icon name="scan" size={18} /> {busy ? 'Checking…' : 'Start scanner'}
          </button>
        )
      )}

      {error && (
        <p role="alert" className="mt-4 border border-[#e8c9b8] bg-[#fff1dc] px-4 py-3 text-[12px] font-semibold text-[#a6672f]">
          {error}
        </p>
      )}

      {result && view && (
        <div className={`mt-4 animate-step-in border p-5 ${view.box}`} role="status">
          <p className="text-[10px] font-bold uppercase tracking-[.16em]">{view.title}</p>
          <h2 className="mt-1 text-[24px] font-bold tracking-[.03em] text-[#1d3c31]">{result.reference}</h2>
          <p className="mt-1 text-[12px] font-semibold">{view.hint(result)}</p>

          <div className="mt-4 grid gap-1.5 bg-white p-4 text-[12px] text-[#465e54]">
            <div className="flex justify-between gap-4">
              <span>Guest</span>
              <strong className="text-right">{result.guest_name}</strong>
            </div>
            <div className="flex justify-between gap-4">
              <span>Visit date</span>
              <strong className="text-right">{formatVisitDate(result.visit_date)}</strong>
            </div>
            <div className="flex justify-between gap-4">
              <span>Guests</span>
              <strong>{result.guests_count}</strong>
            </div>
            {result.cottages.map((c) => (
              <div key={c.name + (c.option ?? '')} className="flex justify-between gap-4">
                <span>{c.name}{c.option ? ` · ${c.option}` : ''}</span>
                <strong>× {c.quantity}</strong>
              </div>
            ))}
            {result.activities.map((a) => (
              <div key={a.name + (a.option ?? '')} className="flex justify-between gap-4">
                <span>{a.name}{a.option ? ` · ${a.option}` : ''}</span>
                <strong>× {a.quantity}</strong>
              </div>
            ))}
            <div className="mt-1 flex justify-between border-t border-[#eeeae2] pt-2">
              <span>Total</span>
              <strong>{peso(Math.round(result.total * 100))}</strong>
            </div>
            <div className="flex justify-between">
              <span>Downpayment paid</span>
              <strong>{peso(Math.round(result.downpayment * 100))}</strong>
            </div>
            <div className="flex justify-between text-forest">
              <span className="font-bold">Balance to collect</span>
              <strong className="text-[17px]">{peso(Math.round(result.balance * 100))}</strong>
            </div>
          </div>

          <div className="mt-4 flex gap-3 max-[640px]:flex-col">
            <button type="button" onClick={scanNext} className={primaryBtn}>
              <Icon name="scan" size={18} /> Scan next
            </button>
            <button
              type="button"
              onClick={() => setResult(null)}
              className="min-h-11 w-full rounded-[3px] border border-[#d7ddd8] bg-white text-[13px] font-bold text-[#466158]"
            >
              Done
            </button>
          </div>
        </div>
      )}

      <form onSubmit={submitManual} className="mt-6 border border-[#dfe4df] bg-white p-4" noValidate>
        <label className="flex flex-col gap-[7px] text-[11px] font-bold text-[#465e54]">
          Or enter the reference number
          <input
            value={manual}
            onChange={(e) => setManual(e.target.value)}
            placeholder="MW-3F9A1C"
            autoComplete="off"
            className="h-[43px] border border-[#d8d5cc] bg-white px-3 text-[13px] uppercase text-forest outline-none focus:border-[#30624d]"
          />
        </label>
        <button
          type="submit"
          disabled={busy}
          className="mt-3 min-h-11 w-full rounded-[3px] border border-[#285444] bg-white text-[13px] font-bold text-[#285444] hover:bg-[#f0f6f1] disabled:opacity-60"
        >
          Check in by reference
        </button>
      </form>
    </div>
  )
}