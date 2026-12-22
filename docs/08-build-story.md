# How SpendLens was built

[Project overview](../README.md) · [Documentation index](README.md)

## Stage 1 · Understand

The [scope](01-understand.md) started with two questions. Where did the money go? Which payments were unusually large for that payee? A renter might pay more for rent than for electricity every month and still care more about a sudden jump in the electricity bill. That led to a comparison with the payee’s own history. The people in the examples are fictional.

## Stage 2 · Plan

The [plan](02-plan.md) kept the app in one browser tab. Plain JavaScript could run the same analysis in the browser and in Node. The [decisions](00-decisions.md) called for synthetic accounts, separate answer keys and whole accounts assigned to development, validation or final testing.

## Stage 3 · Build

The [generator](../scripts/history.js) creates six months of purchases and bills, then raises selected amounts. The [CSV writer](../scripts/generate.js) keeps the original amounts and labels in separate JSON files. The [evaluator](../scripts/evaluate.js) predicts each statement before matching its answers by transaction ID.

The browser uses the same parser and rules. Selecting a total reveals its payments. Expanding a row shows what the rules used. The [demo test](../tests/sample.test.js) verifies the sample against development account 16 from seed 4211.

## Stage 4 · Test and freeze

[Automated browser checks](03-regression.md) covered the local production preview. Large invalid files exposed slow error rendering. The picker now limits files to 1 MiB and the page displays at most 50 errors.

The [selection rule](04-validation-rule.md) was committed as `23e8c26` before validation. It ranked eligible candidates by precision and selected five earlier payments and a 2× median cutoff. On [validation](05-validation-results.md), that setting caught 35 of 99 planted increases with nine false flags.

**The project owner overrode the rule after validation and before final scoring.** Requiring three earlier payments and using 3× the median caught 53 of 99 increases with 14 false flags. The owner accepted five more false flags to catch 18 more increases, and kept the selected ₹2,000.00 amount-only baseline.

The [freeze](06-freeze.md) at `4039a10` preceded the single [held-out evaluation](07-evaluation.md). Precision was high, but the detector missed 93 of 134 planted increases.

## Stage 5 · Review

Repeatedly sorting a payee’s full history made large imports slow. A running median replaced those sorts in `d073b50`. The review also found that “Card Palace” could inherit the history of “Palace”. Commit `58ee0f0` preserved channel words in merchant names unless a separator identifies a prefix.

Further fixes distinguished guessed categories from flagged amounts, explained when no amounts could be checked, labeled India Standard Time and preserved ID order for tied payments. The review also corrected UTF-8 error locations, accessibility links and the Node.js version requirement, and strengthened the build check for GitHub Pages.

These changes came **after scoring**. The published results still describe `4039a10`. The original run recorded no input file hashes, so its exact local inputs cannot be verified from the saved output alone.

## Stage 6 · Document

The [README](../README.md) walks through a category guess and a flagged payment from the bundled statement. The [index](README.md) connects the original plan, validation decision and final results so readers can follow the evidence without repeating the held-out run.

## Stage 7 · Deploy

Commit `f3c7892` fixed Indian digit grouping in flag explanations. Commit `2dc949f` added the [GitHub Pages workflow](../.github/workflows/pages.yml). The first deployment failed with HTTP 404. The rerun passed after Pages setup. Commit `5db03ae` added the [live demo](https://eshwarkalbande.github.io/spendlens/) to the README.

Codex used Playwright in Chromium to check the live site.

- The demo showed 127 payments totaling ₹2,98,260.20. Codex checked every page of all six category filters and confirmed the counts. At viewport widths of 1280 px and 390 px, the **Guessed category** marker was visible without expanding the payment.
- A valid synthetic CSV loaded. An invalid amount triggered a row error and cleared totals and transactions. Reset and reload restored the demo. Codex repeated the import and reset checks offline.
- Statement processing produced no observed network requests or WebSocket connections. Browser storage and cookies stayed empty. Codex observed no console errors or uncaught JavaScript errors.

A physical phone, a real screen reader and other browser engines remain untested.

## Stage 8 · Automate

Commit `db5a714` added a [read-only check](../.github/workflows/pr-checks.yml) that runs `npm ci`, `npm test` and `npm run build` on pull requests targeting `master` without deploying. [PR #1](https://github.com/Eshwarkalbande/spendlens/pull/1) merged as `4155b2b`. All 65 tests passed. The PR check and the subsequent Pages deployment both passed.
