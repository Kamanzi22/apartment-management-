// Rwandan Francs have no commonly used subunit, so amounts are shown and
// stored as whole numbers with thousands separators (e.g. "1,000,000 RWF").
export function formatRWF(amount: number): string {
  return `${new Intl.NumberFormat('en-US').format(Math.round(amount))} RWF`
}

// Accepts comma-grouped input like "1,000,000" or "1000000" from a text
// field and returns a plain number, safe against empty/invalid input.
export function parseAmountInput(value: string | null | undefined): number {
  if (!value) return 0
  const cleaned = value.replace(/,/g, '').trim()
  const n = parseFloat(cleaned)
  return Number.isFinite(n) ? n : 0
}

// Live formatting for a money text field while the user types. RWF is whole numbers only, so
// everything but digits is dropped (a pasted "1,200.50" keeps its whole part, 1200). Commas start
// at 5 digits: "1000" stays "1000", "10000" becomes "10,000", "1234567" becomes "1,234,567".
// Capped at 15 digits so the value stays an exact JS number.
export function formatAmountInput(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return ''
  const whole = typeof value === 'number'
    ? (Number.isFinite(value) ? String(Math.round(Math.abs(value))) : '')
    : value.split('.')[0]
  const digits = whole.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 15)
  if (digits.length < 5) return digits
  return new Intl.NumberFormat('en-US').format(Number(digits))
}
