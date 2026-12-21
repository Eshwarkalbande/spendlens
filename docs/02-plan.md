# SpendLens · Stage 2 · Plan

**Goal for the month** — Publish a free demo where someone can open a fictional statement, trace a category total to its payments and understand why a payment was flagged. Keep the [stage 1 scope and CSV format](01-understand.md#synthetic-statement). One file represents one fictional account's outgoing INR purchases and bills. Exclude shared-expense transfers to friends.

## Stack

Version checks in this Windows shell returned Node **v24.14.1**, npm **11.11.0** and Git **2.53.0.windows.2**. Windows could not launch `python`, `python3` or `py`. Nothing was installed. The packages and commands below are for implementation.

| Choice | Why it fits |
| --- | --- |
| HTML, CSS and plain JavaScript modules | A file picker, totals, a filterable table and flag explanations fit on one page. Plain JavaScript keeps setup small. |
| Node 24, npm and [Node's test runner](https://nodejs.org/api/test.html) | Run the generator, evaluation and tests locally. Import the same analysis functions as the browser. Commit the lockfile so others can reproduce the build. |
| [Papa Parse](https://www.papaparse.com/docs) bundled with [Vite](https://vite.dev/guide/) | Handle quoted commas and CSV errors consistently. Vite adds a build step but packages the parser, sample and page together without a CDN. |
| [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) via [GitHub Actions](https://vite.dev/guide/static-deploy.html#github-pages) | Free static hosting for the public repo. Run tests, build with the repository base path and publish only `dist/`. No application server or database to maintain. |

## Architecture and files

The browser reads the bundled sample by default or a selected file as text. Both go through the same steps.

1. Parse and validate the five required columns. Reject missing values, repeated IDs, invalid timestamps or channels and malformed or nonpositive amounts. Show row and field errors and clear any previous totals. Never show partial results.
2. Convert amounts to integer paise, sort by time and run both rules below. Sum by category. Selecting a total shows the rows behind it.
3. Keep the file and results in page memory only. Clear them on reset, replacement or page exit. Label the picker **Synthetic CSV only**. Treat descriptions as plain text. Never send filenames, rows, errors or results anywhere. Keep them out of URLs, logs and persistent storage. Include no analytics, external assets or upload endpoint.

Node reads generated files from disk, calls the same functions on CSV text, then joins predictions to the answer key for scoring. Only the sample CSV ships with the page.

~~~text
index.html, src/main.js, src/style.css   page and file picker
src/core/                               CSV checks, payee rules, categories, flags, totals
samples/                                one synthetic demo CSV
scripts/                                generator, split settings and evaluator
data/                                   local generated statements and separate keys
tests/                                  small fixtures and automated checks
docs/                                   decisions, plan and evaluation report
.github/workflows/                      test, build and publish
README.md                               live link, format and reproduction steps
~~~

## How the rules work

**Recognize a payee.** Standardize case, spaces and punctuation. Strip known channel prefixes and reference patterns. Use a short list of aliases found in development descriptions so “Glowgrid Pwr” and “Glowgrid Power” match. Keep unfamiliar names separate and never group blank names together. Two businesses in the same category need separate histories.

**Suggest a category.** First look for an exact known payee. Otherwise try whole words or phrases such as “cafe” for Food or “electricity” for Bills. Show the matching clue. A trained text classifier could pick up more spelling variations, but simple rules are easier to inspect and less work to ship. Start with rules.

Use Food, Travel, Rent, Bills, Shopping and Other. When clues conflict or are absent, suggest the most frequent development category and mark it **Guessed category**. This can inflate that category, so show how much of each total comes from these guesses. Score every suggestion. Keep Other for actual remaining spending.

**Flag a large payment.** Look only at strictly earlier payments to that payee in this file. Evaluate tied timestamps together before adding them to history. Below the minimum count, show **insufficient history** and never flag. Otherwise sort the prior amounts and take the middle value, averaging the middle pair for an even count. Flag only when the current amount exceeds the chosen multiple of that median.

For example, with three earlier bills of ₹800, ₹820 and ₹900, the median is ₹820. If three bills qualify and the multiplier is 3, ₹3,450 exceeds ₹2,460. Show the amount, count, median and cutoff. A first rent payment of ₹18,000 still gets no flag. These settings illustrate the rule. A flag asks for review and makes no claim about fraud.

## Synthetic data and evaluation

**Generate locally.** Plan for `npm run generate` to read fixed seeds and split settings. Start with three seeds, each producing 50 independent accounts with six months of payments. Vary recurring bills, everyday purchases, timing, channels and legitimate large expenses. Choose purpose and payee before rendering aliases, typos, references and ambiguous descriptions.

Raise selected amounts after a payee has prior history. Vary the increases independently of the detector cutoff. Use identical ID and text generation for ordinary and planted rows. Store true payee, category, injection status, reason and original amount in a separate key indexed by file and transaction ID. Only the five visible CSV fields reach the analysis functions.

**Split by account before writing rules.** Start with a 60% development, 20% validation and 20% test split per seed. Keep every variant of a history in one split. Reserve some payees and all their aliases, some description templates and one injection pattern exclusively for test. Use one set of rules across seeds. Reset payee history at the start of every file.

| Run | Accounts per seed | Use |
| --- | ---: | --- |
| `npm run evaluate -- dev` | 30 | Inspect timelines and labels, write rules, establish the most common category and debug scoring. Draw the demo from here. |
| `npm run evaluate -- validation` | 10 | Compare minimum histories of 2, 3 or 5 and median multiples of 2, 3 or 4. Also tune a single rupee cutoff for the amount-only baseline. |
| `npm run evaluate -- test` | 10 | After freezing the generator, seeds, rules and both detectors' settings, score once and report all seeds. Keep test errors out of tuning. |

Prefer high precision across seeds. Exclude settings that never flag, check raw counts for tiny samples and prefer higher recall when precision is similar. Record why the chosen setting won. If none produce useful flags, report that limitation.

**Compare against two baselines.** One always predicts the most common development category. The other flags by amount alone. Verify a one-to-one match between predictions and labels. Show results by seed and overall, plus category performance on familiar versus unseen payees.

- Report accuracy, macro-F1, per-category counts and scores, and a confusion matrix. Give a present but never predicted category zero F1. Check coverage before freezing and withhold full macro-F1 if any category is absent.
- Report precision, recall, true flags, false flags, missed injections and the share with insufficient history. Those rows count as unflagged, so missed injections still count. Mark undefined ratios explicitly. Results measure recovery of synthetic labels only.

## Four-week schedule

| Week | Work and finish line |
| --- | --- |
| 1 | Set up the project, generator and CSV checks. Inspect development histories by hand. Test quoted fields, bad rows, reproducible seeds and split separation. Load a valid sample locally. |
| 2 | Build both rules, category totals, row filtering and explanations. Test totals against input, aliases, tied times, exact cutoffs and first payments. Change a later amount and verify earlier flags stay identical. |
| 3 | Finish scoring and baselines. Inspect development errors, validate settings and freeze them. Check the production build under the project path. End feature work here. |
| 4 | Reserve two days for regression, privacy and browser checks, one for final scoring and the report, one for deployment and README instructions, and one for fixes and retesting. Verify the live link in a fresh browser session. |

**Privacy check before release and on the live link.** After the page loads, clear the browser's Network panel. Open valid and invalid synthetic files with distinctive names and text, inspect totals and flags, then reset. Expect no new requests from these actions. Repeat offline, check browser storage and reload to confirm only the sample returns.

## Risks and fallbacks

| If this happens | Fallback |
| --- | --- |
| File handling causes a request or leaves data behind | Disable file selection and publish the sample alone until the privacy check passes. |
| Similar names merge unrelated payees or histories are short | Remove doubtful aliases, show insufficient history and publish the coverage loss. |
| Too few injections or rare categories make scores unstable | Add independent accounts before freezing. Keep any anomaly-heavy stress run separate. Report gaps found after freezing. |
| The schedule slips or large files slow the page | Keep a plain table, cap file size with a clear error and drop optional charts. Preserve testing and release time. |
| GitHub Pages is unavailable | Rebuild for the site root and publish only the static output via [Cloudflare Pages Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/) on its [free plan](https://developers.cloudflare.com/pages/platform/limits/). Repeat the live checks and link the working URL in the README. |
