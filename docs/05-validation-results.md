# Stage 4 · Synthetic validation results

Run `npm run evaluate -- validation` from the repository root with the existing validation files. The command reports each seed and pooled results, including per-category scores and confusion matrices. It reads only the validation statements and their keys. The [final evaluation](07-evaluation.md) was completed separately.

The [selection rule](04-validation-rule.md) was committed separately in `23e8c26` before scoring. The comparison covers 30 accounts, 5,285 payments and 99 injected increases. These are tuning results on synthetic data. Validation left the app defaults and categorizer unchanged. The [freeze](06-freeze.md) followed validation.

## What the rule picked

**Payee median — 5 earlier payments, strictly over 2× the median.** The 44 flags include 35 true and 9 false flags. Precision is 79.55% and recall is 35.35%. Of 64 misses, 63 had insufficient history. The five-payment requirement left 1,828 of 5,285 payments without an amount check.

**The precision gain is small relative to the lost coverage.** Compared with the current 3-prior, 3× placeholder, precision rose by 0.44 percentage points using unrounded ratios. The selected setting avoided 5 false flags but missed 18 more injections. It had higher precision than the placeholder on two of three seeds. The committed rule rewards any precision advantage once the floors are met. That makes the choice sensitive to a small number of flags. Review this tradeoff before freezing.

**Amount only — strictly over ₹2,000.** It caught 56 injections, missed 43 and raised 200 false flags. The ₹20,000 cutoff had higher precision but only 29 flags and 10.10% recall, below both pooled floors.

| Seed | Payments | Injections | Median true / false | Median precision | Median recall | Amount true / false | Amount precision | Amount recall |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1709 | 1,743 | 35 | 15 / 2 | 0.8824 | 0.4286 | 16 / 66 | 0.1951 | 0.4571 |
| 4211 | 1,749 | 31 | 9 / 3 | 0.7500 | 0.2903 | 20 / 65 | 0.2353 | 0.6452 |
| 8317 | 1,793 | 33 | 11 / 4 | 0.7333 | 0.3333 | 20 / 69 | 0.2247 | 0.6061 |

## All candidates pooled

Insufficient counts all payments with too little history. The next column counts injected payments in that group, already included in misses. Amount-only thresholds use no history. The floors were 30 flags pooled, 5 flags per seed and 25% pooled recall.

| Setting | Flags | True flags | False flags | Missed | Precision | Recall | Insufficient | Missed in that group | Selection |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| 2 prior, 2× | 115 | 85 | 30 | 14 | 0.7391 | 0.8586 | 846 | 13 | eligible |
| 2 prior, 3× | 89 | 69 | 20 | 30 | 0.7753 | 0.6970 | 846 | 13 | eligible |
| 2 prior, 4× | 74 | 54 | 20 | 45 | 0.7297 | 0.5455 | 846 | 13 | eligible |
| 3 prior, 2× | 81 | 63 | 18 | 36 | 0.7778 | 0.6364 | 1218 | 35 | eligible |
| 3 prior, 3× | 67 | 53 | 14 | 46 | 0.7910 | 0.5354 | 1218 | 35 | eligible |
| 3 prior, 4× | 56 | 42 | 14 | 57 | 0.7500 | 0.4242 | 1218 | 35 | eligible |
| 5 prior, 2× | 44 | 35 | 9 | 64 | 0.7955 | 0.3535 | 1828 | 63 | selected |
| 5 prior, 3× | 37 | 29 | 8 | 70 | 0.7838 | 0.2929 | 1828 | 63 | eligible |
| 5 prior, 4× | 32 | 24 | 8 | 75 | 0.7500 | 0.2424 | 1828 | 63 | ineligible |
| Over ₹250 | 2669 | 98 | 2571 | 1 | 0.0367 | 0.9899 | n/a | n/a | eligible |
| Over ₹500 | 1688 | 92 | 1596 | 7 | 0.0545 | 0.9293 | n/a | n/a | eligible |
| Over ₹1000 | 664 | 79 | 585 | 20 | 0.1190 | 0.7980 | n/a | n/a | eligible |
| Over ₹1500 | 330 | 64 | 266 | 35 | 0.1939 | 0.6465 | n/a | n/a | eligible |
| Over ₹2000 | 256 | 56 | 200 | 43 | 0.2188 | 0.5657 | n/a | n/a | selected |
| Over ₹3000 | 240 | 40 | 200 | 59 | 0.1667 | 0.4040 | n/a | n/a | eligible |
| Over ₹5000 | 219 | 19 | 200 | 80 | 0.0868 | 0.1919 | n/a | n/a | ineligible |
| Over ₹10000 | 201 | 10 | 191 | 89 | 0.0498 | 0.1010 | n/a | n/a | ineligible |
| Over ₹20000 | 29 | 10 | 19 | 89 | 0.3448 | 0.1010 | n/a | n/a | ineligible |

## Categorization

| Method | Correct / 5,285 | Accuracy | Macro-F1 | Category guesses | Correct guesses |
| --- | ---: | ---: | ---: | ---: | ---: |
| Payee and keyword rules | 4,900 | 0.9272 | 0.8629 | 945 | 560 |
| Keyword only | 4,290 | 0.8117 | 0.7427 | 2,379 | 1,384 |
| Always Food (development majority) | 2,444 | 0.4624 | 0.1054 | n/a | n/a |

All six categories were represented. All 385 errors from the combined rules were category guesses assigned to Food. They included 55 Rent, 82 Bills, 154 Shopping and 94 Other payments. These results cannot establish performance on real statements.
