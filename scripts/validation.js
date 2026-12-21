// Candidate order is the final tie-break in docs/04-validation-rule.md.
export const validationSettings = [
  ...[2, 3, 5].flatMap(minHistory => [2, 3, 4].map(multiplier => ({
    id: `${minHistory} prior, ${multiplier}×`, minHistory, multiplier,
  }))),
  ...[250, 500, 1000, 1500, 2000, 3000, 5000, 10000, 20000].map(cutoffINR => ({
    id: 'Over ₹' + cutoffINR, cutoffINR,
  })),
]

export function eligible({ pooled, perSeed }) {
  return pooled.flags >= 30 && pooled.recall !== null && pooled.recall >= 0.25 &&
    perSeed.every(score => score.flags >= 5)
}

// Call separately for each family. Stable sorting preserves the grid order.
export function selectSetting(candidates) {
  const worstPrecision = candidate => Math.min(...candidate.perSeed.map(score => score.precision))
  return candidates.filter(eligible).sort((a, b) =>
    b.pooled.precision - a.pooled.precision ||
    b.pooled.recall - a.pooled.recall ||
    worstPrecision(b) - worstPrecision(a)
  )[0] ?? null
}
