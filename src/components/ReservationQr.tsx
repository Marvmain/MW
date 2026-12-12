import { useEffect, useState } from 'react'
import QRCode from 'qrcode'

export default function ReservationQr({ token, reference }: { token: string; reference: string }) {
  const [src, setSrc] = useState('')
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    QRCode.toDataURL(`MW:${token}`, {
      width: 320,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#0f2a21', light: '#ffffff' },
    })
      .then((url) => {
        if (!cancelled) setSrc(url)
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [token])

  return (
    <div className="border border-[#d8d5cc] bg-white p-5 text-center">
      <p className="text-[10px] font-bold uppercase tracking-[.16em] text-sage">Your entry pass</p>
      <p className="mt-1.5 text-[13px] font-semibold text-forest">Show this QR code at the gate</p>
      {failed ? (
        <p className="mt-4 text-[12px] text-[#ae673c]">
          We could not draw the QR code. Please show your reference number <strong>{reference}</strong> at the gate instead.
        </p>
      ) : src ? (
        <>
          <img src={src} alt={`QR code for reservation ${reference}`} width={220} height={220} className="mx-auto mt-4 h-[220px] w-[220px]" />
          <p className="mt-2 text-[12px] font-bold tracking-[.08em] text-forest">{reference}</p>
          <a
            href={src}
            download={`${reference}-qr.png`}
            className="mt-3 inline-flex min-h-10 items-center justify-center rounded-[3px] border border-[#d7ddd8] bg-white px-4 text-[12px] font-bold text-[#466158] no-underline hover:bg-[#f4f6f3]"
          >
            Save QR code
          </a>
        </>
      ) : (
        <div className="mx-auto mt-4 h-[220px] w-[220px] animate-pulse bg-[#eef2ee]" aria-label="Preparing your QR code" />
      )}
    </div>
  )
}