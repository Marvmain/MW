import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { imageUrl } from '../lib/images'
import { checkProof, submitPaymentProof } from '../lib/proofs'
import { peso } from '../lib/money'
import { useCountdown } from '../lib/useCountdown'
import { useFeedback } from './Feedback'
import HoldTimer from './HoldTimer'
import type { PaymentMethod } from '../types'
import Icon from './Icon'

type Props = {
  reservationId: string
  downpayment: number
  expiresAt: string
  onUploaded: () => void
}

export default function PaymentStep({ reservationId, downpayment, expiresAt, onUploaded }: Props) {
  const { toast } = useFeedback()
  const remaining = useCountdown(expiresAt)
  const expired = remaining === 0

  const [methods, setMethods] = useState<PaymentMethod[]>([])
  const [selected, setSelected] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [drag, setDrag] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')

  // Preview is derived from `file`, so it is computed instead of stored in state.
  const preview = useMemo(
    () => (file && file.type.startsWith('image/') ? URL.createObjectURL(file) : null),
    [file],
  )

  // Revoke the previous object URL when the file changes or the component unmounts.
  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview)
    }
  }, [preview])

  useEffect(() => {
    let cancelled = false
    supabase
      .from('payment_methods')
      .select('*')
      .order('sort_order')
      .order('created_at')
      .then(({ data }) => {
        if (cancelled || !data) return
        setMethods(data as PaymentMethod[])
        if (data.length > 0) setSelected((data[0] as PaymentMethod).id)
      })
    return () => {
      cancelled = true
    }
  }, [])

  function onPickFile(f: File | null) {
    setFile(f)
    setUploadError(f ? checkProof(f) ?? '' : '')
  }

  async function sendProof(e: React.FormEvent) {
    e.preventDefault()
    if (!file || expired) return
    const problem = checkProof(file)
    if (problem) return setUploadError(problem)
    setUploading(true)
    setUploadError('')
    try {
      await submitPaymentProof(reservationId, file)
      onUploaded()
    } catch (err) {
      setUploadError((err as Error).message)
    }
    setUploading(false)
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text)
      toast('Number copied.')
    } catch {
      toast('Could not copy. Please copy it by hand.', 'error')
    }
  }

  const method = methods.find((m) => m.id === selected) ?? methods[0]
  const qrUrl = method ? imageUrl(method.qr_image_path) : null

  return (
    <div>
      <div className="rounded-xl bg-[#eff3ee] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[10px] font-bold uppercase tracking-[.16em] text-sage">Payment step</p>
          <HoldTimer expiresAt={expiresAt} />
        </div>

        {methods.length > 1 && (
          <div className="mt-3 flex flex-wrap gap-2" role="tablist" aria-label="Payment method">
            {methods.map((m) => (
              <button
                key={m.id}
                type="button"
                role="tab"
                aria-selected={m.id === method?.id}
                onClick={() => setSelected(m.id)}
                className={`rounded-full border px-4 py-1.5 text-[12px] font-bold ${
                  m.id === method?.id ? 'border-[#285444] bg-[#285444] text-white' : 'border-[#d3ddd3] bg-white text-[#466158] hover:bg-[#f4f7f3]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        )}

        {!method ? (
          <p className="mt-4 text-[12px] leading-[1.7] text-[#728078]">
            Payment details are not available right now. Please contact the resort to get them, then upload your receipt below.
          </p>
        ) : (
          <div className="mt-4 flex gap-5 max-[640px]:flex-col">
            {qrUrl && (
              <div className="shrink-0 max-[640px]:mx-auto">
                <img src={qrUrl} alt={`${method.label} QR code`} className="h-[150px] w-[150px] rounded-xl bg-white object-contain p-2 shadow-[0_2px_8px_rgba(27,56,44,.08)]" />
                <a href={qrUrl} target="_blank" rel="noreferrer" className="mt-2 block text-center text-[11px] font-bold text-[#285444] underline">
                  Open full-size QR
                </a>
              </div>
            )}
            <div className="min-w-0 flex-1">
              <h3 className="text-[17px] font-bold tracking-[-.015em] text-forest">
                {qrUrl ? 'Scan to pay your 30% downpayment' : 'Send your 30% downpayment'}
              </h3>
              <p className="mt-1.5 text-[12px] leading-[1.6] text-[#728078]">
                {qrUrl
                  ? `Open ${method.label} and scan this QR code. On your phone, open the full-size QR, save it, and choose it from your gallery in the app's scanner. Then upload your successful payment receipt below.`
                  : `Send the amount below to this ${method.label} account, then upload your successful payment receipt.`}
              </p>
              <div className="mt-4 grid gap-2.5 border-t border-[#dde6dd] pt-3 text-[12px]">
                <div className="flex justify-between gap-3">
                  <span className="text-[#728078]">Account name</span>
                  <strong className="text-right text-forest">{method.account_name}</strong>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[#728078]">Account number</span>
                  <span className="flex items-center gap-2">
                    <strong className="tracking-[.03em] text-forest">{method.account_number}</strong>
                    <button
                      type="button"
                      onClick={() => copy(method.account_number)}
                      className="rounded-md border border-[#d3ddd3] bg-white px-2 py-1 text-[10px] font-bold text-[#466158] hover:bg-[#f4f7f3]"
                    >
                      Copy
                    </button>
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[#728078]">Amount due</span>
                  <strong className="text-[22px] tracking-[-.02em] text-forest">{peso(Math.round(downpayment * 100))}</strong>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <form onSubmit={sendProof} noValidate>
        <label
          onDragOver={(e) => {
            e.preventDefault()
            setDrag(true)
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDrag(false)
            const dropped = e.dataTransfer.files?.[0]
            if (dropped) onPickFile(dropped)
          }}
          className={`relative mt-5 flex cursor-pointer items-center gap-4 rounded-xl border border-dashed p-4 transition-colors focus-within:border-[#285444] ${
            drag ? 'border-[#285444] bg-[#eff6ee]' : 'border-[#b9c8be] bg-white'
          }`}
        >
          <span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-lg bg-[#eff3ee] text-[#285444]">
            {preview ? <img src={preview} alt="" className="h-full w-full object-cover" /> : <Icon name="upload" size={20} />}
          </span>
          <span className="min-w-0">
            <strong className="block truncate text-[13px] text-forest">{file ? file.name : 'Upload 30% downpayment proof'}</strong>
            <small className="text-[11px] text-[#728078]">
              {file ? `${(file.size / 1024 / 1024).toFixed(2)} MB · tap to replace` : 'Drop your JPG, PNG, WebP or PDF here · up to 5 MB'}
            </small>
          </span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            onChange={(e) => onPickFile(e.target.files?.[0] ?? null)}
            aria-label="Payment proof"
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </label>

        {expired && (
          <p role="alert" className="mt-3 text-[12px] font-semibold text-[#ae673c]">
            The hold has expired. Please make a new reservation.
          </p>
        )}
        {uploadError && (
          <p role="alert" className="mt-3 text-[12px] font-semibold text-[#ae673c]">
            {uploadError}
          </p>
        )}

        <button
          type="submit"
          disabled={!file || uploading || !!uploadError || expired}
          className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#285444] px-6 text-[13px] font-bold text-white transition-colors hover:bg-[#214638] disabled:opacity-60"
        >
          {uploading ? 'Uploading…' : 'Submit payment proof'} <Icon name="arrow" />
        </button>
      </form>

      <div className="mt-5 flex items-start gap-3 text-[#285444]">
        <Icon name="lock" size={16} />
        <p className="text-[11px] leading-[1.6] text-[#728078]">
          <strong className="block text-[12px] text-forest">Your information is secure</strong>
          Payment proof is reviewed only by authorized resort staff.
        </p>
      </div>
    </div>
  )
}