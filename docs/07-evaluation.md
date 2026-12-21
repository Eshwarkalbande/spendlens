# SpendLens · Final held-out evaluation

**Synthetic data only.** The 30 held-out accounts contained 5,900 payments and 134 planted amount increases. The results measure agreement with generator labels. They cannot establish performance on real bank statements, identify fraud or tell us which payments a person would want to review.

- **The detector raised few false alarms but missed most increases.** Of 45 flags, 41 matched injections. Precision was 0.9111 and recall was 0.3060. Insufficient history accounted for 84 of 93 misses.
- **The categorizer got 5,036 of 5,900 payments right.** Accuracy was 0.8536 and six-class macro-F1 was 0.8109. Accuracy dropped to 0.5881 on unfamiliar payees, where the combined rules tied the keyword baseline.
- **Food absorbed every classification error.** Of 3,646 payments assigned to Food, 864 belonged to other categories. A spending breakdown can add up correctly while overstating Food.

[Run record](#run-record) · [Detection](#detection) · [Categories](#categories) · [Payee familiarity](#payee-familiarity) · [Class scores and matrices](#class-scores-and-matrices) · [Raw output](07-test-output.txt)

## Run record

**After scoring.** The running median optimization and the fix for channel words in merchant names came after the single held-out run. All numbers in this report belong to commit `4039a10`.

**Input verification limit.** The freeze recorded the generator version and seeds. The run used local statements and answer keys without recording file hashes. Matching transaction IDs confirms that predictions and labels pair up, but cannot detect an edited amount or label under the same ID. The saved output supports checking the reported arithmetic. It cannot independently establish the exact file contents used for scoring.

The working tree was clean at freeze commit `4039a108a19ceba8819e07cf53afec84390bad67`. All 56 tests passed under Node 24.14.1 before the single `npm run evaluate -- test` invocation. The command exited successfully. The [captured output](07-test-output.txt) is the source for every test table below. Checks against that output reconciled per-seed counts with the pooled results and the class tables with their confusion matrices.

**Owner override after validation, before test scoring.** The [selection rule](04-validation-rule.md) picked five prior payments and 2× the median. The owner chose three prior payments and 3× because it caught 18 more injections at the cost of five additional false flags on [validation](05-validation-results.md). The owner accepted the rule's ₹2,000.00 amount-only cutoff. The [freeze](06-freeze.md) records that decision. Only the frozen settings were scored on the held-out accounts. There was no test-set sweep or retuning.

Each of seeds 1709, 4211 and 8317 contributed ten accounts. The run used existing statements with the categorizer, payee rules and generator from `7e9a933`. Predictions used only the five visible CSV fields. History restarted for each file. After prediction the evaluator joined the file's answer key one-to-one by transaction ID. Pooled ratios use summed counts across seeds. All ratios are shown to four decimal places. The three seed ranges describe the observed spread, with no inference to a wider population.

## Detection

The frozen rule requires three strictly earlier payments to the same normalized payee and flags an amount strictly above 3× their median. Tied times do not supply history to one another. The baseline flags any payment strictly above ₹2,000.00. Precision divides true flags by all flags. Recall divides true flags by all injected payments, including injections with insufficient history.

| Seed | Method | Payments | Injected | Flags | True flags | False flags | Missed | Precision | Recall |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Pooled | 3× median | 5900 | 134 | 45 | 41 | 4 | 93 | 0.9111 | 0.3060 |
| Pooled | Amount only | 5900 | 134 | 261 | 67 | 194 | 67 | 0.2567 | 0.5000 |
| 1709 | 3× median | 2122 | 45 | 14 | 13 | 1 | 32 | 0.9286 | 0.2889 |
| 1709 | Amount only | 2122 | 45 | 85 | 20 | 65 | 25 | 0.2353 | 0.4444 |
| 4211 | 3× median | 1906 | 50 | 16 | 14 | 2 | 36 | 0.8750 | 0.2800 |
| 4211 | Amount only | 1906 | 50 | 90 | 29 | 61 | 21 | 0.3222 | 0.5800 |
| 8317 | 3× median | 1872 | 39 | 15 | 14 | 1 | 25 | 0.9333 | 0.3590 |
| 8317 | Amount only | 1872 | 39 | 86 | 18 | 68 | 21 | 0.2093 | 0.4615 |

Across seeds, median-rule precision ranged from 0.8750 to 0.9333 and recall from 0.2800 to 0.3590. Only 14–16 flags per seed support those precision estimates. The amount baseline caught 26 more injections in total but raised 190 more false flags. It had higher recall and lower precision on every seed.

### Insufficient history

The detector could not check 3,237 of 5,900 payments. It left all of them unflagged. Of the 134 injected payments, 84 fell into this group, leaving only 50 that could trigger a flag. Nine of the 50 did not exceed the cutoff. History measures are **n/a** for the amount-only baseline on every seed and overall.

| Seed | Payments | Insufficient history | Share | All misses | Missed with insufficient history | Missed with enough history |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Pooled | 5900 | 3237 | 0.5486 | 93 | 84 | 9 |
| 1709 | 2122 | 1130 | 0.5325 | 32 | 29 | 3 |
| 4211 | 1906 | 1078 | 0.5656 | 36 | 33 | 3 |
| 8317 | 1872 | 1029 | 0.5497 | 25 | 22 | 3 |

Insufficient history accounted for 0.9032 of all detector misses. A genuinely short history and an unresolved alias can both leave too few earlier payments under the normalized name. The aggregate output does not separate those causes or identify individual false alarms.

## Categories

The combined rules try known payees and aliases first, then whole-word keywords. The keyword baseline uses the same cleanup without alias resolution. Both assign Food and mark a guess for review when evidence is missing or conflicts. All guesses count toward accuracy. Always Food uses the fixed development majority and has no review marker.

| Seed | Method | Correct | Total | Accuracy | Macro-F1 | Guesses | Correct guesses | Wrong guesses |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Pooled | Combined | 5036 | 5900 | 0.8536 | 0.8109 | 1969 | 1105 | 864 |
| Pooled | Always Food | 2782 | 5900 | 0.4715 | 0.1068 | n/a | n/a | n/a |
| Pooled | Keyword only | 4561 | 5900 | 0.7731 | 0.7389 | 3016 | 1677 | 1339 |
| 1709 | Combined | 1848 | 2122 | 0.8709 | 0.8130 | 692 | 418 | 274 |
| 1709 | Always Food | 1041 | 2122 | 0.4906 | 0.1097 | n/a | n/a | n/a |
| 1709 | Keyword only | 1690 | 2122 | 0.7964 | 0.7423 | 1061 | 629 | 432 |
| 4211 | Combined | 1616 | 1906 | 0.8478 | 0.8026 | 672 | 382 | 290 |
| 4211 | Always Food | 903 | 1906 | 0.4738 | 0.1072 | n/a | n/a | n/a |
| 4211 | Keyword only | 1483 | 1906 | 0.7781 | 0.7344 | 980 | 557 | 423 |
| 8317 | Combined | 1572 | 1872 | 0.8397 | 0.8160 | 605 | 305 | 300 |
| 8317 | Always Food | 838 | 1872 | 0.4476 | 0.1031 | n/a | n/a | n/a |
| 8317 | Keyword only | 1388 | 1872 | 0.7415 | 0.7381 | 975 | 491 | 484 |

Combined accuracy ranged from 0.8397 to 0.8709 and macro-F1 from 0.8026 to 0.8160. The rules beat both baselines on each seed. Only 1,105 of 1,969 review guesses were correct (0.5612). All 864 wrong guesses went to Food. Travel contributed the most errors by count (464). Rent had the lowest recall (105 of 180, or 0.5833). Perfect Food recall reflects the fallback and comes with Food precision of 0.7630.

## Payee familiarity

An **unfamiliar** payment has an exact `underlying_payee` identity absent from the union of all 90 development keys across the three seeds. The evaluator used matched identities only after prediction. A new spelling or a first payment in one account can still be familiar. The same reference applies to every seed.

| Seed | Method | Familiar payments | Correct | Accuracy | Macro-F1 | Unfamiliar payments | Correct | Accuracy | Macro-F1 |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Pooled | Combined | 5259 | 4659 | 0.8859 | 0.8266 | 641 | 377 | 0.5881 | undefined |
| Pooled | Always Food | 5259 | 2550 | 0.4849 | 0.1088 | 641 | 232 | 0.3619 | undefined |
| Pooled | Keyword only | 5259 | 4184 | 0.7956 | 0.7493 | 641 | 377 | 0.5881 | undefined |
| 1709 | Combined | 1915 | 1710 | 0.8930 | 0.8239 | 207 | 138 | 0.6667 | undefined |
| 1709 | Always Food | 1915 | 945 | 0.4935 | 0.1101 | 207 | 96 | 0.4638 | undefined |
| 1709 | Keyword only | 1915 | 1552 | 0.8104 | 0.7495 | 207 | 138 | 0.6667 | undefined |
| 4211 | Combined | 1668 | 1477 | 0.8855 | 0.8220 | 238 | 139 | 0.5840 | undefined |
| 4211 | Always Food | 1668 | 811 | 0.4862 | 0.1090 | 238 | 92 | 0.3866 | undefined |
| 4211 | Keyword only | 1668 | 1344 | 0.8058 | 0.7485 | 238 | 139 | 0.5840 | undefined |
| 8317 | Combined | 1676 | 1472 | 0.8783 | 0.8337 | 196 | 100 | 0.5102 | undefined |
| 8317 | Always Food | 1676 | 794 | 0.4737 | 0.1072 | 196 | 44 | 0.2245 | undefined |
| 8317 | Keyword only | 1676 | 1288 | 0.7685 | 0.7478 | 196 | 100 | 0.5102 | undefined |

The combined rules miscategorized 264 of 641 payments to unfamiliar payees. Accuracy on that group ranged from 0.5102 to 0.6667. The combined rules and keywords got the same number right on unfamiliar payees on every seed. The full 475-payment advantage over keywords came from familiar payees. Unfamiliar payments lacked at least one of the six actual classes on each seed and overall, so six-class macro-F1 is undefined throughout that group.

## Class scores and matrices

[Pooled](#pooled) · [Seed 1709](#seed-1709) · [Seed 4211](#seed-4211) · [Seed 8317](#seed-8317)

Each method has a class table followed by its confusion matrix. Rows are actual categories and columns are predictions. TP, FP and FN count true positives, false positives and false negatives for the named category. Precision is TP divided by predicted count. Recall is TP divided by actual count. F1 is twice TP divided by the sum of actual and predicted counts. Macro-F1 averages the six unrounded F1 scores. A zero denominator gives `undefined`. A present class with no predictions has zero F1.

### Pooled

#### Combined rules

| Category | Actual | Predicted | TP | FP | FN | Precision | Recall | F1 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Food | 2782 | 3646 | 2782 | 864 | 0 | 0.7630 | 1.0000 | 0.8656 |
| Travel | 1961 | 1497 | 1497 | 0 | 464 | 1.0000 | 0.7634 | 0.8658 |
| Rent | 180 | 105 | 105 | 0 | 75 | 1.0000 | 0.5833 | 0.7368 |
| Bills | 360 | 253 | 253 | 0 | 107 | 1.0000 | 0.7028 | 0.8254 |
| Shopping | 337 | 216 | 216 | 0 | 121 | 1.0000 | 0.6409 | 0.7812 |
| Other | 280 | 183 | 183 | 0 | 97 | 1.0000 | 0.6536 | 0.7905 |

| Actual ↓ / predicted → | Food | Travel | Rent | Bills | Shopping | Other |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Food | 2782 | 0 | 0 | 0 | 0 | 0 |
| Travel | 464 | 1497 | 0 | 0 | 0 | 0 |
| Rent | 75 | 0 | 105 | 0 | 0 | 0 |
| Bills | 107 | 0 | 0 | 253 | 0 | 0 |
| Shopping | 121 | 0 | 0 | 0 | 216 | 0 |
| Other | 97 | 0 | 0 | 0 | 0 | 183 |

#### Always Food

| Category | Actual | Predicted | TP | FP | FN | Precision | Recall | F1 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Food | 2782 | 5900 | 2782 | 3118 | 0 | 0.4715 | 1.0000 | 0.6409 |
| Travel | 1961 | 0 | 0 | 0 | 1961 | undefined | 0.0000 | 0.0000 |
| Rent | 180 | 0 | 0 | 0 | 180 | undefined | 0.0000 | 0.0000 |
| Bills | 360 | 0 | 0 | 0 | 360 | undefined | 0.0000 | 0.0000 |
| Shopping | 337 | 0 | 0 | 0 | 337 | undefined | 0.0000 | 0.0000 |
| Other | 280 | 0 | 0 | 0 | 280 | undefined | 0.0000 | 0.0000 |

| Actual ↓ / predicted → | Food | Travel | Rent | Bills | Shopping | Other |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Food | 2782 | 0 | 0 | 0 | 0 | 0 |
| Travel | 1961 | 0 | 0 | 0 | 0 | 0 |
| Rent | 180 | 0 | 0 | 0 | 0 | 0 |
| Bills | 360 | 0 | 0 | 0 | 0 | 0 |
| Shopping | 337 | 0 | 0 | 0 | 0 | 0 |
| Other | 280 | 0 | 0 | 0 | 0 | 0 |

#### Keyword only

| Category | Actual | Predicted | TP | FP | FN | Precision | Recall | F1 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Food | 2782 | 4121 | 2782 | 1339 | 0 | 0.6751 | 1.0000 | 0.8060 |
| Travel | 1961 | 1089 | 1089 | 0 | 872 | 1.0000 | 0.5553 | 0.7141 |
| Rent | 180 | 76 | 76 | 0 | 104 | 1.0000 | 0.4222 | 0.5938 |
| Bills | 360 | 215 | 215 | 0 | 145 | 1.0000 | 0.5972 | 0.7478 |
| Shopping | 337 | 216 | 216 | 0 | 121 | 1.0000 | 0.6409 | 0.7812 |
| Other | 280 | 183 | 183 | 0 | 97 | 1.0000 | 0.6536 | 0.7905 |

| Actual ↓ / predicted → | Food | Travel | Rent | Bills | Shopping | Other |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Food | 2782 | 0 | 0 | 0 | 0 | 0 |
| Travel | 872 | 1089 | 0 | 0 | 0 | 0 |
| Rent | 104 | 0 | 76 | 0 | 0 | 0 |
| Bills | 145 | 0 | 0 | 215 | 0 | 0 |
| Shopping | 121 | 0 | 0 | 0 | 216 | 0 |
| Other | 97 | 0 | 0 | 0 | 0 | 183 |

### Seed 1709

#### Combined rules

| Category | Actual | Predicted | TP | FP | FN | Precision | Recall | F1 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Food | 1041 | 1315 | 1041 | 274 | 0 | 0.7916 | 1.0000 | 0.8837 |
| Travel | 701 | 563 | 563 | 0 | 138 | 1.0000 | 0.8031 | 0.8908 |
| Rent | 60 | 35 | 35 | 0 | 25 | 1.0000 | 0.5833 | 0.7368 |
| Bills | 120 | 81 | 81 | 0 | 39 | 1.0000 | 0.6750 | 0.8060 |
| Shopping | 103 | 67 | 67 | 0 | 36 | 1.0000 | 0.6505 | 0.7882 |
| Other | 97 | 61 | 61 | 0 | 36 | 1.0000 | 0.6289 | 0.7722 |

| Actual ↓ / predicted → | Food | Travel | Rent | Bills | Shopping | Other |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Food | 1041 | 0 | 0 | 0 | 0 | 0 |
| Travel | 138 | 563 | 0 | 0 | 0 | 0 |
| Rent | 25 | 0 | 35 | 0 | 0 | 0 |
| Bills | 39 | 0 | 0 | 81 | 0 | 0 |
| Shopping | 36 | 0 | 0 | 0 | 67 | 0 |
| Other | 36 | 0 | 0 | 0 | 0 | 61 |

#### Always Food

| Category | Actual | Predicted | TP | FP | FN | Precision | Recall | F1 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Food | 1041 | 2122 | 1041 | 1081 | 0 | 0.4906 | 1.0000 | 0.6582 |
| Travel | 701 | 0 | 0 | 0 | 701 | undefined | 0.0000 | 0.0000 |
| Rent | 60 | 0 | 0 | 0 | 60 | undefined | 0.0000 | 0.0000 |
| Bills | 120 | 0 | 0 | 0 | 120 | undefined | 0.0000 | 0.0000 |
| Shopping | 103 | 0 | 0 | 0 | 103 | undefined | 0.0000 | 0.0000 |
| Other | 97 | 0 | 0 | 0 | 97 | undefined | 0.0000 | 0.0000 |

| Actual ↓ / predicted → | Food | Travel | Rent | Bills | Shopping | Other |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Food | 1041 | 0 | 0 | 0 | 0 | 0 |
| Travel | 701 | 0 | 0 | 0 | 0 | 0 |
| Rent | 60 | 0 | 0 | 0 | 0 | 0 |
| Bills | 120 | 0 | 0 | 0 | 0 | 0 |
| Shopping | 103 | 0 | 0 | 0 | 0 | 0 |
| Other | 97 | 0 | 0 | 0 | 0 | 0 |

#### Keyword only

| Category | Actual | Predicted | TP | FP | FN | Precision | Recall | F1 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Food | 1041 | 1473 | 1041 | 432 | 0 | 0.7067 | 1.0000 | 0.8282 |
| Travel | 701 | 427 | 427 | 0 | 274 | 1.0000 | 0.6091 | 0.7571 |
| Rent | 60 | 24 | 24 | 0 | 36 | 1.0000 | 0.4000 | 0.5714 |
| Bills | 120 | 70 | 70 | 0 | 50 | 1.0000 | 0.5833 | 0.7368 |
| Shopping | 103 | 67 | 67 | 0 | 36 | 1.0000 | 0.6505 | 0.7882 |
| Other | 97 | 61 | 61 | 0 | 36 | 1.0000 | 0.6289 | 0.7722 |

| Actual ↓ / predicted → | Food | Travel | Rent | Bills | Shopping | Other |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Food | 1041 | 0 | 0 | 0 | 0 | 0 |
| Travel | 274 | 427 | 0 | 0 | 0 | 0 |
| Rent | 36 | 0 | 24 | 0 | 0 | 0 |
| Bills | 50 | 0 | 0 | 70 | 0 | 0 |
| Shopping | 36 | 0 | 0 | 0 | 67 | 0 |
| Other | 36 | 0 | 0 | 0 | 0 | 61 |

### Seed 4211

#### Combined rules

| Category | Actual | Predicted | TP | FP | FN | Precision | Recall | F1 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Food | 903 | 1193 | 903 | 290 | 0 | 0.7569 | 1.0000 | 0.8616 |
| Travel | 603 | 454 | 454 | 0 | 149 | 1.0000 | 0.7529 | 0.8590 |
| Rent | 60 | 32 | 32 | 0 | 28 | 1.0000 | 0.5333 | 0.6957 |
| Bills | 120 | 87 | 87 | 0 | 33 | 1.0000 | 0.7250 | 0.8406 |
| Shopping | 122 | 75 | 75 | 0 | 47 | 1.0000 | 0.6148 | 0.7614 |
| Other | 98 | 65 | 65 | 0 | 33 | 1.0000 | 0.6633 | 0.7975 |

| Actual ↓ / predicted → | Food | Travel | Rent | Bills | Shopping | Other |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Food | 903 | 0 | 0 | 0 | 0 | 0 |
| Travel | 149 | 454 | 0 | 0 | 0 | 0 |
| Rent | 28 | 0 | 32 | 0 | 0 | 0 |
| Bills | 33 | 0 | 0 | 87 | 0 | 0 |
| Shopping | 47 | 0 | 0 | 0 | 75 | 0 |
| Other | 33 | 0 | 0 | 0 | 0 | 65 |

#### Always Food

| Category | Actual | Predicted | TP | FP | FN | Precision | Recall | F1 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Food | 903 | 1906 | 903 | 1003 | 0 | 0.4738 | 1.0000 | 0.6429 |
| Travel | 603 | 0 | 0 | 0 | 603 | undefined | 0.0000 | 0.0000 |
| Rent | 60 | 0 | 0 | 0 | 60 | undefined | 0.0000 | 0.0000 |
| Bills | 120 | 0 | 0 | 0 | 120 | undefined | 0.0000 | 0.0000 |
| Shopping | 122 | 0 | 0 | 0 | 122 | undefined | 0.0000 | 0.0000 |
| Other | 98 | 0 | 0 | 0 | 98 | undefined | 0.0000 | 0.0000 |

| Actual ↓ / predicted → | Food | Travel | Rent | Bills | Shopping | Other |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Food | 903 | 0 | 0 | 0 | 0 | 0 |
| Travel | 603 | 0 | 0 | 0 | 0 | 0 |
| Rent | 60 | 0 | 0 | 0 | 0 | 0 |
| Bills | 120 | 0 | 0 | 0 | 0 | 0 |
| Shopping | 122 | 0 | 0 | 0 | 0 | 0 |
| Other | 98 | 0 | 0 | 0 | 0 | 0 |

#### Keyword only

| Category | Actual | Predicted | TP | FP | FN | Precision | Recall | F1 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Food | 903 | 1326 | 903 | 423 | 0 | 0.6810 | 1.0000 | 0.8102 |
| Travel | 603 | 344 | 344 | 0 | 259 | 1.0000 | 0.5705 | 0.7265 |
| Rent | 60 | 23 | 23 | 0 | 37 | 1.0000 | 0.3833 | 0.5542 |
| Bills | 120 | 73 | 73 | 0 | 47 | 1.0000 | 0.6083 | 0.7565 |
| Shopping | 122 | 75 | 75 | 0 | 47 | 1.0000 | 0.6148 | 0.7614 |
| Other | 98 | 65 | 65 | 0 | 33 | 1.0000 | 0.6633 | 0.7975 |

| Actual ↓ / predicted → | Food | Travel | Rent | Bills | Shopping | Other |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Food | 903 | 0 | 0 | 0 | 0 | 0 |
| Travel | 259 | 344 | 0 | 0 | 0 | 0 |
| Rent | 37 | 0 | 23 | 0 | 0 | 0 |
| Bills | 47 | 0 | 0 | 73 | 0 | 0 |
| Shopping | 47 | 0 | 0 | 0 | 75 | 0 |
| Other | 33 | 0 | 0 | 0 | 0 | 65 |

### Seed 8317

#### Combined rules

| Category | Actual | Predicted | TP | FP | FN | Precision | Recall | F1 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Food | 838 | 1138 | 838 | 300 | 0 | 0.7364 | 1.0000 | 0.8482 |
| Travel | 657 | 480 | 480 | 0 | 177 | 1.0000 | 0.7306 | 0.8443 |
| Rent | 60 | 38 | 38 | 0 | 22 | 1.0000 | 0.6333 | 0.7755 |
| Bills | 120 | 85 | 85 | 0 | 35 | 1.0000 | 0.7083 | 0.8293 |
| Shopping | 112 | 74 | 74 | 0 | 38 | 1.0000 | 0.6607 | 0.7957 |
| Other | 85 | 57 | 57 | 0 | 28 | 1.0000 | 0.6706 | 0.8028 |

| Actual ↓ / predicted → | Food | Travel | Rent | Bills | Shopping | Other |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Food | 838 | 0 | 0 | 0 | 0 | 0 |
| Travel | 177 | 480 | 0 | 0 | 0 | 0 |
| Rent | 22 | 0 | 38 | 0 | 0 | 0 |
| Bills | 35 | 0 | 0 | 85 | 0 | 0 |
| Shopping | 38 | 0 | 0 | 0 | 74 | 0 |
| Other | 28 | 0 | 0 | 0 | 0 | 57 |

#### Always Food

| Category | Actual | Predicted | TP | FP | FN | Precision | Recall | F1 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Food | 838 | 1872 | 838 | 1034 | 0 | 0.4476 | 1.0000 | 0.6185 |
| Travel | 657 | 0 | 0 | 0 | 657 | undefined | 0.0000 | 0.0000 |
| Rent | 60 | 0 | 0 | 0 | 60 | undefined | 0.0000 | 0.0000 |
| Bills | 120 | 0 | 0 | 0 | 120 | undefined | 0.0000 | 0.0000 |
| Shopping | 112 | 0 | 0 | 0 | 112 | undefined | 0.0000 | 0.0000 |
| Other | 85 | 0 | 0 | 0 | 85 | undefined | 0.0000 | 0.0000 |

| Actual ↓ / predicted → | Food | Travel | Rent | Bills | Shopping | Other |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Food | 838 | 0 | 0 | 0 | 0 | 0 |
| Travel | 657 | 0 | 0 | 0 | 0 | 0 |
| Rent | 60 | 0 | 0 | 0 | 0 | 0 |
| Bills | 120 | 0 | 0 | 0 | 0 | 0 |
| Shopping | 112 | 0 | 0 | 0 | 0 | 0 |
| Other | 85 | 0 | 0 | 0 | 0 | 0 |

#### Keyword only

| Category | Actual | Predicted | TP | FP | FN | Precision | Recall | F1 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Food | 838 | 1322 | 838 | 484 | 0 | 0.6339 | 1.0000 | 0.7759 |
| Travel | 657 | 318 | 318 | 0 | 339 | 1.0000 | 0.4840 | 0.6523 |
| Rent | 60 | 29 | 29 | 0 | 31 | 1.0000 | 0.4833 | 0.6517 |
| Bills | 120 | 72 | 72 | 0 | 48 | 1.0000 | 0.6000 | 0.7500 |
| Shopping | 112 | 74 | 74 | 0 | 38 | 1.0000 | 0.6607 | 0.7957 |
| Other | 85 | 57 | 57 | 0 | 28 | 1.0000 | 0.6706 | 0.8028 |

| Actual ↓ / predicted → | Food | Travel | Rent | Bills | Shopping | Other |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Food | 838 | 0 | 0 | 0 | 0 | 0 |
| Travel | 339 | 318 | 0 | 0 | 0 | 0 |
| Rent | 31 | 0 | 29 | 0 | 0 | 0 |
| Bills | 48 | 0 | 0 | 72 | 0 | 0 |
| Shopping | 38 | 0 | 0 | 0 | 74 | 0 |
| Other | 28 | 0 | 0 | 0 | 0 | 57 |
