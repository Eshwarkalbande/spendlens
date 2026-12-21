# Stage 4 · Selection rule before validation

Use only the 10 synthetic validation accounts for each of seeds 1709, 4211
and 8317. Run every candidate on the same payments. Start each file with
empty history and make all predictions from its five visible fields before
joining the key by transaction ID. Report each seed and pool counts across
the three seeds for selection.

## Candidates

- **Payee median** — Try minimum histories of 2, 3 and 5 strictly earlier
  payments, each with 2×, 3× and 4× the earlier median. Enumerate by history
  first, then multiplier, in ascending order.
- **Amount only** — Try fixed INR cutoffs of ₹250, ₹500, ₹1,000, ₹1,500,
  ₹2,000, ₹3,000, ₹5,000, ₹10,000 and ₹20,000, in that order. This spans
  everyday purchases through large bills and includes the development
  placeholder. The baseline gets its own selection across nine candidates
  and uses no history.

Both comparisons are strictly greater than the cutoff. An injection with
insufficient history counts as a miss. Include all injections in recall.
Report insufficient history as inapplicable for amount only. Report ratios
with a zero denominator as undefined.

## How to choose

Apply these steps independently to each family.

1. Require at least **30 flags pooled**, **5 flags in every seed** and
   **25% pooled recall**. The count floors guard against a handful of lucky
   flags or a result driven entirely by one seed. The recall floor rules out
   missing more than three quarters of the planted events. These are working
   safeguards for this synthetic comparison, not estimates of reliability.
2. Rank eligible settings by **highest pooled precision** (true flags divided
   by all flags). Break exact ties by higher pooled recall, then higher
   minimum precision across the three seeds, then first in the listed order.
   Compare unrounded ratios. Use pooled counts rather than averaging ratios.
3. If no candidate qualifies, report no selection for that family and stop
   for discussion. Do not relax the rule or add candidates after scoring.
   Report the full grid, including ineligible candidates, and the cost in
   missed events and false flags.

For categories, compare the existing payee and keyword rules, keyword-only
baseline and the constant development majority (Food). Include category guesses
and report accuracy and six-class macro-F1. Do not learn a new majority
from validation. No selection here changes the app defaults or freezes a rule.
