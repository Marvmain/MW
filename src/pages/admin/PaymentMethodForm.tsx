import { useRef, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useModal } from '../../lib/useModal'
import { checkImage, imageUrl, removeImage, uploadImage } from '../../lib/images'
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
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [removeQr, setRemoveQr] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const existingQr = method?.qr_image_path ? imageUrl(method.qr_image_path) : null

  function onPickFile(f: File | null) {
    if (preview) URL.revokeObjectURL(preview)
    setFile(f)
    setPreview(f ? URL.createObjectURL(f) : null)
    setRemoveQr(false)
    setError(f ? checkImage(f) ?? '' : '')
  }

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    const l = label.trim()
    const n = accountName.trim()
    const num = accountNumber.trim()
    if (l.length < 2 || l.length > 40) return setError('Enter a label like GCash or BDO (2 to 40 characters).')
    if (n.length < 2 || n.length > 80) return setError('Enter the account name (2 to 80 characters).')
    if (num.length < 3 || num.length > 60) return setError('Enter the account or mobile number (3 to 60 characters).')
    if (file) {
      const problem = checkImage(file)
      if (problem) return setError(problem)
    }

    setSaving(true)
    let newPath: string | null = null
    try {
      if (file) newPath = await uploadImage('payment-qr', file)
      const row = {
        label: l,
        account_name: n,
        account_number: num,
        is_active: active,
        ...(newPath ? { qr_image_path: newPath } : removeQr ? { qr_image_path: null } : {}),
      }
      const { error: dbError } = method
        ? await supabase.from('payment_methods').update(row).eq('id', method.id)
        : await supabase.from('payment_methods').insert({ ...row, sort_order: nextOrder })
      if (dbError) throw dbError
      if (method?.qr_image_path && (newPath || removeQr)) await removeImage(method.qr_image_path)
      if (preview) URL.revokeObjectURL(preview)
      onSaved()
    } catch (err) {
      if (newPath) await removeImage(newPath)
      setError('Could not save. ' + ((err as { message?: string })?.message ?? 'Please try again.'))
    }
    setSaving(false)
  }

  const inputClass = 'h-[43px] border border-[#d8d5cc] bg-white px-3 text-[13px] text-forest outline-none focus:border-[#30624d]'
  const labelClass = 'flex flex-col gap-[7px] text-[11px] font-bold text-[#465e54]'
  const shownQr = preview ?? (removeQr ? null : existingQr)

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
            <input className={inputClass} value={accountNumber} onChange={(e) => setAccountNumber(e.target.value)} />
          </label>

          <div>
            <span className={labelClass}>Payment QR code (optional, JPG, PNG or WebP up to 5 MB)</span>
            <div className="mt-2 flex items-center gap-4">
              <div className="grid h-[88px] w-[88px] shrink-0 place-items-center overflow-hidden bg-white ring-1 ring-[#d8d5cc]">
                {shownQr ? <img src={shownQr} alt="QR preview" className="h-full w-full object-contain" /> : <span className="text-[10px] text-[#9ba49f]">No QR</span>}
              </div>
              <div className="grid gap-2">
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => onPickFile(e.target.files?.[0] ?? null)} className="text-[12px]" />
                {existingQr && !file && (
                  <label className="flex items-center gap-2 text-[12px] font-semibold text-[#465e54]">
                    <input type="checkbox" checked={removeQr} onChange={(e) => setRemoveQr(e.target.checked)} className="h-4 w-4" />
                    Remove the current QR
                  </label>
                )}
              </div>
            </div>
            <p className="mt-2 text-[11px] text-[#728078]">Guests see this image on the payment step. Upload your real GCash or bank QR, nothing else.</p>
          </div>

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