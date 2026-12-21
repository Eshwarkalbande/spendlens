const grouping = new Intl.NumberFormat('en-IN')

// Medians and cutoffs can carry extra decimal places beyond whole paise.
export function formatINR(paise, extraDigits = 0) {
  const value = BigInt(paise)
  const places = 2 + extraDigits
  const scale = 10n ** BigInt(places)
  const fraction = String(value % scale).padStart(places, '0')
  return '₹' + grouping.format(value / scale) + '.' + fraction.slice(0, 2) + fraction.slice(2).replace(/0+$/, '')
}
