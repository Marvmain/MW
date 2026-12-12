import { useRef, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useModal } from '../../lib/useModal'
import type { PaymentMethod } from '../../types'

export default function PaymentMethodForm({
  method,
  nextOrder,
  onClose,
  onSaved,
}: {
  method: PaymentMethod | null
  nextOrder: number
  onClose: () => void
  onSaved: () => void
}) {
  const panelRef = useRef<HTMLFormElement>(null)
  useModal(panelRef, onClose)

  const [label, setLabel] = useState(method?.label ?? '')
  const [accountName, setAccountName] = useState(method?.account_name ?? '')
  const [accountNumber, setAccountNumber] = useState(method?.account_number ?? '')
  const [active, setActive] = useState(method?.is_active ?? true)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    const l = label.trim()
    const n = accountName.trim()
    const num = accountNumber.trim()
    if (l.length < 2 || l.length > 40) return setError('Enter a label like GCash or BDO (2 to 40 characters).')
    if (n.length < 2 || n.length > 80) return setError('Enter the account name (2 to 80 characters).')
    if (num.length < 3 || num.length > 60) return setError('Enter the account or mobile number (3 to 60 characters).')

    setSaving(true)
    const row = { label: l, account_name: n, account_number: num, is_active: active }
    const { error: dbError } = method
      ? await supabase.from('payment_methods').update(row).eq('id', method.id)
      : await supabase.from('payment_methods').insert({ ...row, sort_order: nextOrder })
    setSaving(false)
    if (dbError) return setError('Could not save. ' + dbError.message)
    onSaved()
  }

  const inputClass = 'h-[43px] border border-[#d8d5cc] bg-white px-3 text-[13px] text-forest outline-none focus:border-[#30624d]'
  const labelClass = 'flex flex-col gap-[7px] text-[11px] font-bold text-[#465e54]'

  return (
    <div className="fixed inset-0 z-50 grid animate-fade-in place-items-center bg-[rgba(11,30,23,.72)] p-5" role="dialog" aria-modal="true" aria-labelledby="method-title">
      <form
        ref={panelRef}
        tabIndex={-1}
        onSubmit={save}
        noValidate
        className="max-h-[94vh] w-full max-w-[520px] animate-modal-in overflow-y-auto bg-paper p-6 shadow-[0_30px_80px_rgba(0,0,0,.25)] outline-none min-[641px]:p-9"
      >
        <h2 id="method-title" className="mb-6 text-[26px] font-bold tracking-[-.035em] text-forest">
          {method ? 'Edit payment method' : 'Add payment method'}
        </h2>
        <div className="grid gap-4">
          <label className={labelClass}>
            Label (what guests see as the title)
            <input className={inputClass} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. GCash" />
          </label>
          <label className={labelClass}>
            Account name
            <input className={inputClass} value={accountName} onChange={(e) => setAccountName(e.target.value)} placeholder="Name on the account" />
          </label>
          <label className={labelClass}>
            Account or mobile number
            <input className={inputClass} value={accountNumber} onChange={(e) => setAccountNumber(e.target.value)} inputMode="text" />
          </label>
          <label className="flex items-center gap-2 text-[12px] font-bold text-[#465e54]">
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="h-4 w-4" />
            Show to guests
          </label>
        </div>
        {error && <p role="alert" className="mt-4 text-[12px] font-semibold text-[#ae673c]">{error}</p>}
        <div className="mt-6 flex gap-3">
          <button type="button" onClick={onClose} className="min-h-11 flex-1 rounded-[3px] border border-[#d7ddd8] bg-white text-[13px] font-bold text-[#466158]">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="min-h-11 flex-1 rounded-[3px] bg-green text-[13px] font-bold text-white hover:brightness-105 disabled:opacity-60">
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </form>
    </div>
  )
}