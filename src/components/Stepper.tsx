import Icon from './Icon'

export default function Stepper({
  value,
  onChange,
  min = 1,
  max = 99,
  label,
}: {
  value: number
  onChange: (n: number) => void
  min?: number
  max?: number
  label: string
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex items-center rounded-lg border border-[#dfe6df] bg-white">
      <button
        type="button"
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={value <= min}
        aria-label={`Decrease ${label}`}
        className="grid h-9 w-9 place-items-center text-forest disabled:opacity-30"
      >
        <Icon name="minus" size={15} />
      </button>
      <span className="min-w-8 text-center text-[13px] font-bold text-forest" aria-live="polite">
        {value}
      </span>
      <button
        type="button"
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={value >= max}
        aria-label={`Increase ${label}`}
        className="grid h-9 w-9 place-items-center text-forest disabled:opacity-30"
      >
        <Icon name="plus" size={15} />
      </button>
    </div>
  )
}