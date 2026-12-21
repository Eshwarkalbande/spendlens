// Placeholder for development comparisons. Tune the fixed cutoff on
// validation data in the test stage, alongside the payee detector settings.
export const amountCutoffINR = 5000

export function amountOnly(amountPaise, cutoffINR = amountCutoffINR) {
  return { flagged: amountPaise > cutoffINR * 100 }
}

export function scoreAnomalies(rows) {
  let trueFlags = 0
  let falseFlags = 0
  let missed = 0
  let insufficient = 0
  let missedWithInsufficientHistory = 0
  for (const { injected, flagged, status } of rows) {
    if (typeof injected !== 'boolean' || typeof flagged !== 'boolean') {
      throw new Error('Anomaly scores require boolean labels and predictions.')
    }
    if (status === 'insufficient history') {
      if (flagged) throw new Error('Cannot flag a payment with insufficient history.')
      insufficient++
      if (injected) missedWithInsufficientHistory++
    }
    if (flagged && injected) trueFlags++
    if (flagged && !injected) falseFlags++
    if (!flagged && injected) missed++
  }

  const flags = trueFlags + falseFlags
  const injections = trueFlags + missed
  return {
    total: rows.length, injections, flags, trueFlags, falseFlags, missed,
    insufficient, missedWithInsufficientHistory,
    insufficientShare: rows.length ? insufficient / rows.length : null,
    precision: flags ? trueFlags / flags : null,
    recall: injections ? trueFlags / injections : null,
  }
}
