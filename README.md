# SpendLens

SpendLens reviews synthetic statements of outgoing INR payments, suggests categories and flags unusually large payments for review.

**Final scoring is complete.** The [evaluation report](docs/07-evaluation.md) covers the single held-out run at `4039a10`, including its limitations. The [captured output](docs/07-test-output.txt) is available for checking the published numbers without repeating the run.

## Run locally

Use Node.js 24.4.0 or later in the 24.x series and npm from the repository root.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. The demo loads automatically. Select a category to see its payments, then expand a description for the reasoning. **Open CSV** accepts synthetic statements up to 1 MiB. The file is processed in tab memory. If validation fails, the page shows up to 50 errors and withholds all totals. **Reset** clears the current file and filters and restores the demo.

**Demo limitation.** Of the ₹1,18,207.77 shown as Food, ₹94,875.18 (80.3%) comes from category guesses. Missing or conflicting clues default to Food, so the total can overstate spending on meals and groceries. Select Food and filter by **Guessed category** to inspect those payments. Choose **Flagged amount** to find unusually large payments. A payment can match either filter or both.

Run `npm run build` to create `dist/` for the `/spendlens/` base path. To preview that build locally, run `npm exec -- vite preview --base=/spendlens/`. No generated dataset is needed to run or build the page. See the [local regression and privacy checks](docs/03-regression.md) for results and limits.

## Generate and test locally

```sh
npm run generate
npm test
npm run evaluate -- dev
```

Tests also work without generating files first. The generator replaces its named outputs on each run. The three fixed seeds in [scripts/accounts.js](scripts/accounts.js) each produce six months of payments for 30 development, 10 validation and 10 test accounts.

## Find a statement

The [demo CSV](samples/demo.csv) is a complete development statement. See the [CSV format](docs/01-understand.md#synthetic-statement). After generation, its source files are available locally.

- `data/4211/dev/statements/account-16.csv` contains only the five statement fields.
- `data/4211/dev/keys/account-16.json` contains the true category, anomaly status, reason, original INR amount and underlying payee for each transaction.

Match files by seed, split and account, then join on `transaction_id` within that pair. Keep the keys local for evaluation. Git ignores `data/` and Vite blocks it on the dev server.

## Validate a statement

Import `parseStatement` from [src/core/parse-statement.js](src/core/parse-statement.js) in Node or the browser. Pass file bytes (`readFileSync(path)` or `await file.arrayBuffer()`) for strict UTF-8 validation. Already decoded strings also work.

Success returns `{ ok: true, transactions }` in file order with `amount_paise` replacing `amount_inr`. Failure returns only `{ ok: false, errors }`. Each error has a row, field and message. The header is row 1. Quoted multiline values stay within one record. Trailing blank lines are ignored.

## Suggest categories

[categorize(description)](src/core/categorize.js) returns a normalized `payee`, one of six categories in `category`, a `needsReview` boolean indicating a category guess and a `reason`. A null payee has no usable name and must never be grouped with other payments. [Payee normalization](src/core/payees.js) handles channel prefixes, marked references and known spelling variants. Unrecognized names keep their own normalized text.

Exact payee matches take priority over whole words. Missing or conflicting clues produce a Food suggestion labeled **Guessed category**. Food is the most frequent category across all development seeds. Other remains a spending category. The prediction code sees only the description.

## Flag unusually large payments

Call [detectAnomalies(transactions, options)](src/core/detect-anomalies.js) once per parsed statement. It returns decisions in chronological order by default. The ledger uses `newestFirst: true`. Both orders keep transaction IDs ascending within equal instants. The detector scores every tied payment before adding any of them to history, even when the timestamps use different offsets.

The date range, ledger and flags show India Standard Time (IST, UTC+05:30). Expanding a payment shows the original timestamp and offset from the CSV. The two dates can differ near midnight.

The [frozen settings](src/core/settings.js) require 3 earlier payments and a 3× multiplier. A shorter history gives `insufficient history` and no flag. Missing payee names never share history.

The detector flags only amounts strictly above the multiplier times the median of earlier payments to that normalized payee. It averages the middle pair for an even count without rounding. Each flag explains the current amount, earlier count, median, multiplier and cutoff. Previously flagged payments stay in history at their visible amounts. A flag asks for review and says nothing about fraud.

## Check development results

After generation, `npm run evaluate -- dev` prints counts, accuracy, macro-F1, class scores and confusion matrices per seed and overall. It includes guesses and compares the rules with always choosing the development majority and with using keywords alone. The keyword baseline uses the same text cleanup and fallback without resolving aliases.

The same command reports anomaly precision, recall, true flags, false flags, misses and insufficient history. Its exploratory sweep compares 2×, 3× and 4× medians with the amount-only baseline, now set to strictly above ₹2,000. Injections with insufficient history count as misses. A zero denominator prints as `undefined`.

The first development run covered 90 synthetic accounts. The rules got 15,013 of 16,087 payments right. Of 2,862 category guesses, 1,074 incorrectly went to Food. For instance, the bare names “Blue Arch” and “BlueArch” lack a clear business clue. All 13,225 confident matches used known payees, so this run provides no evidence about the combined rules' keyword fallback on unfamiliar payees. The development data was used to write the rules.

At 3×, the detector found 176 of 313 injections and raised 45 false flags. A separate check of development labels after prediction traced all 45 to planned appliance purchases. Of 137 misses, 49 had fewer than three earlier payments even for the underlying payee, 57 lost history because aliases stayed separate, and 31 did not exceed the cutoff. For example, “Liltbeam” and “Liltbeam Fiber” currently have separate histories.

## Reproduce validation

With the validation files in place, run `npm run evaluate -- validation`. This compares the current categorizer with both baselines and applies the [precommitted rule](docs/04-validation-rule.md) separately to the payee and amount-only candidates. The [validation tables](docs/05-validation-results.md) show the original selection.

After validation the owner chose 3 earlier payments and 3× the median for better recall, overriding the rule's 5 and 2× selection. The [freeze record](docs/06-freeze.md) documents that decision and the accepted ₹2,000 baseline. See the [final results](docs/07-evaluation.md) for the completed run.
