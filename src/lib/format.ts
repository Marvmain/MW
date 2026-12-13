// Formats a Philippine mobile number while the guest types: 0917 123 4567 or +63 917 123 4567
export function formatMobile(input: string) {
  const plus = input.trim().startsWith('+')
  const digits = input.replace(/\D/g, '')
  if (plus) {
    const d = digits.slice(0, 12)
    return ['+' + d.slice(0, 2), d.slice(2, 5), d.slice(5, 8), d.slice(8, 12)].filter(Boolean).join(' ')
  }
  const d = digits.slice(0, 11)
  return [d.slice(0, 4), d.slice(4, 7), d.slice(7, 11)].filter(Boolean).join(' ')
}