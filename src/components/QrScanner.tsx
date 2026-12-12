import { useEffect, useRef, useState } from 'react'
import jsQR from 'jsqr'

export default function QrScanner({ active, onScan }: { active: boolean; onScan: (text: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const callback = useRef(onScan)
  const [error, setError] = useState('')
  const unsupportedMessage =
    typeof navigator !== 'undefined' && !navigator.mediaDevices?.getUserMedia
      ? window.isSecureContext
        ? 'This browser cannot use the camera.'
        : 'The camera only works on a secure (https) page.'
      : ''

  useEffect(() => {
    callback.current = onScan
  })

  useEffect(() => {
    if (!active) return

    if (!navigator.mediaDevices?.getUserMedia) {
      return
    }

    let stream: MediaStream | null = null
    let frame = 0
    let stopped = false
    let found = false
    let last = 0

    function tick(time: number) {
      frame = window.requestAnimationFrame(tick)
      const video = videoRef.current
      const canvas = canvasRef.current
      if (found || !video || !canvas || video.readyState < 2 || !video.videoWidth) return
      if (time - last < 140) return
      last = time

      const scale = Math.min(1, 640 / video.videoWidth)
      const w = Math.max(1, Math.floor(video.videoWidth * scale))
      const h = Math.max(1, Math.floor(video.videoHeight * scale))
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      if (!ctx) return
      ctx.drawImage(video, 0, 0, w, h)
      const image = ctx.getImageData(0, 0, w, h)
      const code = jsQR(image.data, w, h, { inversionAttempts: 'dontInvert' })
      if (code?.data) {
        found = true
        callback.current(code.data)
      }
    }

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
      .then(async (s) => {
        if (stopped) {
          s.getTracks().forEach((t) => t.stop())
          return
        }
        setError('')
        stream = s
        const video = videoRef.current
        if (!video) return
        video.srcObject = s
        await video.play()
        frame = window.requestAnimationFrame(tick)
      })
      .catch((err: unknown) => {
        const name = (err as { name?: string })?.name
        setError(
          name === 'NotAllowedError'
            ? 'Camera permission was denied. Allow camera access in your browser settings, or enter the reference number below.'
            : name === 'NotFoundError'
              ? 'No camera was found on this device.'
              : 'The camera could not be started.',
        )
      })

    return () => {
      stopped = true
      window.cancelAnimationFrame(frame)
      stream?.getTracks().forEach((t) => t.stop())
      if (videoRef.current) videoRef.current.srcObject = null
    }
  }, [active])

  return (
    <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[10px] bg-deep">
      <video ref={videoRef} muted playsInline className="h-full w-full object-cover" />
      <canvas ref={canvasRef} className="hidden" />
      {error || unsupportedMessage ? (
        <p role="alert" className="absolute inset-0 grid place-items-center p-6 text-center text-[13px] font-semibold text-white">
          {error || unsupportedMessage}
        </p>
      ) : (
        <>
          <div className="pointer-events-none absolute inset-0 grid place-items-center">
            <span className="aspect-square h-[58%] rounded-lg border-2 border-white/80 shadow-[0_0_0_999px_rgba(0,0,0,.35)]" />
          </div>
          <p className="absolute inset-x-0 bottom-3 text-center text-[11px] font-semibold text-white">
            Point the camera at the guest’s QR code
          </p>
        </>
      )}
    </div>
  )
}