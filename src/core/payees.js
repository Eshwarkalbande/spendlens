// Only merge exact development aliases with a distinctive name or business
// clue. Bare shared names like "Mint Kite" could refer to different businesses.
const aliases = new Map()
const categories = new Map()

function register(category, name, ...variants) {
  categories.set(name, category)
  for (const variant of variants) aliases.set(variant, name)
}

register('Food', 'mint kite cafe', 'mint kte cafe')
register('Food', 'copper plum kitchen', 'copper plum', 'coppr plum')
register('Food', 'pear loop grocers', 'pear loop grocery')
register('Food', 'trellis cart market', 'trelis mkt')
register('Travel', 'mint kite cabs', 'mintkite cab', 'mint kte taxi')
register('Travel', 'orbit finch metro', 'orbit finch', 'orbt finch')
register('Rent', 'blue arch rent', 'blu arch rent')
register('Rent', 'leafwheel homes', 'leafwel homes')
register('Bills', 'glowgrid power', 'glowgrid pwr', 'glowgrd electricity')
register('Bills', 'sparkfern energy', 'sparkfrn power')
register('Bills', 'liltbeam fiber', 'lilt beam net')
register('Shopping', 'blue arch goods', 'blu arch store')
register('Other', 'cloudpip cinema', 'cloud pip cine')

// Shared with the keyword baseline. Never strip arbitrary merchant numbers.
export function cleanDescription(description) {
  return description.normalize('NFKC').toLowerCase().trim()
    // Require a slash, colon or spaced dash. "Card Palace" is a merchant name.
    .replace(/^(?:upi|card|neft)(?:\s*[/:]\s*|\s+-(?:\s+|$))/, '')
    .replace(/(?:^|[\s,/-])(?:ref(?:erence)?[\s.:#-]+|#\s*)[a-z0-9]+$/, '')
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim()
    // A channel alone, possibly followed by a reference, supplies no payee.
    .replace(/^(?:upi|card|neft)$/, '')
}

// null means there is no payee to group. Unfamiliar names keep their own key.
export function normalizePayee(description) {
  const name = cleanDescription(description)
  return name ? aliases.get(name) ?? name : null
}

export function knownCategory(payee) {
  return categories.get(payee)
}
