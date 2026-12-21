# Stage 4 · Freeze before final scoring

## Owner decision after validation

The project owner overrode the detector selection **after reviewing validation
and before any final test scoring**. The [original rule](04-validation-rule.md)
at `23e8c26` selected five earlier payments and 2× the median. The owner
chose three earlier payments and 3× the median to retain more recall. The
[validation results](05-validation-results.md) at `7e9a933` remain the record
of the original selection. This is a post-validation judgment and must be
identified as such in the final report.

| Synthetic validation, 99 injections | True flags | False flags | Missed | Precision | Recall |
| --- | ---: | ---: | ---: | ---: | ---: |
| Rule selection, 5 prior and 2× | 35 | 9 | 64 | 79.55% | 35.35% |
| Owner override, 3 prior and 3× | 53 | 14 | 46 | 79.10% | 53.54% |

The override caught 18 additional injections for five additional false
flags. From the unrounded counts, precision fell by 0.44 percentage points
and recall rose by 18.18 points. The owner accepted the rule's amount-only
selection of ₹2,000.

## Frozen inputs and rules

- [Shared settings](../src/core/settings.js) supply both the browser detector
  and the evaluator. Require at least three strictly earlier payments to the
  normalized payee in this file. Flag only amounts strictly above 3× the
  median. Use integer paise and exact comparisons, averaging the two middle
  values for even histories. Score ties together before updating history.
  Include earlier flags in history. Missing payees and short histories cannot
  flag. The independent amount-only baseline flags strictly above ₹2,000.00
  regardless of history.
- **Categorizer version** — Git revision `7e9a933`, including
  [categorize.js](../src/core/categorize.js) (blob `ea39d118`) and
  [payees.js](../src/core/payees.js) (blob `835bb7db`). Retain the existing
  cleanup, exact payee and alias matches, then whole-word keywords. Missing
  or conflicting clues give a Food guess marked for review. Include every
  guess. Compare with always predicting Food (the pooled development
  majority) and keyword matching alone with the same cleanup and fallback.
- **Data version** — Keep `scripts/accounts.js`, `random.js`, `history.js`
  and `generate.js` as of `7e9a933`. Seeds **1709, 4211, 8317** each have
  30 development, 10 validation and 10 held-out accounts. Preserve account
  assignment, six-month histories, aliases, templates and planted patterns.
  Use the existing files. The generator unit tests use separate fixture
  seeds that never enter the study.

## Final run, reserved for the scoring chunk

From the repository root with Node 24 and the locked dependencies, run once
when authorized.

```sh
npm run evaluate -- test
```

This command was prepared at freeze and has **not been run**. It accepts no
extra arguments. Score all 30 held-out files with only the frozen settings.
Do not sweep candidates, refit a baseline or tune from test errors. Record
the Git revision of the run. Keep the validation override visible alongside
the final results.

Only the five visible CSV fields reach prediction. Reset history for each
statement. After predicting all its rows, join that file's key one-to-one by
`transaction_id`. Reject missing, duplicate or extra IDs and invalid labels.

**Unfamiliar payees** have an exact `underlying_payee` value absent from the
union of the 90 development answer keys across all seeds. Build this reference
from matched development rows after prediction. Use the same reference for
each seed. A new spelling of a familiar merchant stays familiar. A first
payment in an account can also be familiar. Missing identities are errors.
Use this information only for reporting, never for prediction or history.

## Report for each seed and all seeds pooled

Pool counts before computing ratios. Display ratios to four decimal places.

1. **Categories** — For the combined rules, always Food and keyword-only,
   show correct and total payments, accuracy, six-category macro-F1, each
   category's actual and predicted counts, TP, FP, FN, precision, recall
   and F1, and the confusion matrix with actual rows and predicted columns.
   Use Food, Travel, Rent, Bills, Shopping and Other in that order. For
   both methods that mark guesses, show total, correct and incorrect guesses.
2. **Familiarity** — For the same three methods, report payment count,
   correct count, accuracy and macro-F1 separately for familiar and unfamiliar
   payees. An empty group stays visible. For every category table, withhold
   macro-F1 if any actual class is absent. A present class with no predictions
   has zero F1. Print undefined ratios as `undefined`.
3. **Anomalies** — For the frozen median rule and amount-only baseline,
   report total payments, injections, flags, true flags, false flags, missed
   injections, precision (true flags / flags) and recall (true flags / all
   injections). Show insufficient-history count, its share of all payments
   and misses within that group for the median rule. Include those misses in
   overall recall. Mark history measures as inapplicable for amount only.

## Known limitations

Synthetic injections measure recovery of planted increases. They cannot
establish real-world performance or fraud. Short histories and unresolved
aliases reduce coverage. Planned large purchases can trigger false flags.
Amount-only checks can flag ordinary high bills. The Food fallback can
inflate spending totals for that category. In the demo, 80.3% of its Food
amount comes from guesses. Sparse unfamiliar groups can lack whole classes,
and a few flags can materially change per-seed precision.
