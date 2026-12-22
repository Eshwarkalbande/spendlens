# SpendLens

SpendLens is a browser demo for someone looking back over their spending, such as a student checking travel costs or a renter comparing bills. It groups one fictional account’s outgoing INR payments by category and flags amounts that are unusually high for the same payee. You can trace each total to its payments and see why a payment was flagged.

**Synthetic statements only.** Keep real bank data out of the demo. A flag asks you to check an amount. It says nothing about fraud or authorization.

[Live demo](https://eshwarkalbande.github.io/spendlens/) · [Final results](#final-results) · [Build story](docs/08-build-story.md) · [Documentation index](docs/README.md)

## Run the demo

Use **Node.js 24.4.0 or later in the 24.x series** and npm. Run these commands from the repository root.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. The bundled [demo CSV](samples/demo.csv) loads automatically. You should see **127 payments totaling ₹2,98,260.20**. No account, API key or generated dataset is needed.

1. Select **Food**, then **Guessed category** in the status filter. Expand the ₹21,500.00 Blue Arch payment. The name gives no clear category clue, so SpendLens guessed Food. The **From guesses** column shows that guesses account for ₹94,875.18 of the ₹1,18,207.77 Food total (80.3%).
2. Select **Reset**, then **Flagged amount**. Expand the ₹516.98 Mint Kite payment. The nine earlier payments to that payee had a median of ₹112.71. Three times that is ₹338.13, so the payment was flagged.
3. Select **36 payments with insufficient history** to see which amounts could not be checked.

## Test, build and preview

Stop the development server with Ctrl+C or use another terminal in the repository root.

```sh
npm test
npm run build
npm exec -- vite preview
```

The tests use Node’s built-in runner and work without a local `data/` directory. The build writes the static site to `dist/`. Open the preview URL printed by Vite at the **`/spendlens/`** path configured for GitHub Pages. Stop the preview with Ctrl+C.

## GitHub Pages and pull requests

The [Pages workflow](.github/workflows/pages.yml) tests and builds on pushes to `master` and manual runs. Only `master` can deploy. The [read-only pull request check](.github/workflows/pr-checks.yml) runs `npm ci`, `npm test` and `npm run build` for PRs targeting `master` without deploying. All 65 tests passed. The check on [PR #1](https://github.com/Eshwarkalbande/spendlens/pull/1) and the deployment after merge both passed.

Codex [checked the live demo](docs/08-build-story.md#stage-7--deploy) in Chromium, covering totals, filters, guess markers, CSV imports, reset, reload and privacy. Codex repeated the import and reset checks offline. A physical phone, a real screen reader and other browser engines remain untested.

## Open a synthetic CSV

Choose **Open CSV** for a UTF-8 file up to **1 MiB**. Use one fictional account per file and include only outgoing purchases and bills. Leave out credits, refunds, reversals and transfers, including shared expenses. The app cannot infer payment purpose from a positive amount alone.

These two rows come from [samples/demo.csv](samples/demo.csv). Open the full file to include the earlier payment history.

```csv
transaction_id,timestamp,description,channel,amount_inr
tx_xoekqafd,2026-01-11T16:18:00+05:30,"Glowgrd Electricity, Ref WNVKF",UPI,774.06
tx_ltbrkcmh,2026-06-20T07:47:00+05:30,UPI/MINTKITE CAB,UPI,516.98
```

Use exactly these five headers, each once. Include at least one payment and fill in every field.

| Column | Required value |
| --- | --- |
| `transaction_id` | Text unique within the file. |
| `timestamp` | ISO 8601 date and time with an explicit offset such as `+05:30` or `Z`. |
| `description` | Fictional payment text. Quote fields containing commas, double quotes or newlines. Double any quotes inside a quoted field. |
| `channel` | `UPI`, `CARD` or `NEFT`. |
| `amount_inr` | Positive INR amount with exactly two decimal places, no currency symbol or grouping commas. Maximum `90071992547409.91`. |

Dates appear in India Standard Time (IST, UTC+05:30). Expand a description to see the original timestamp and offset. If validation fails, SpendLens withholds all totals and lists up to 50 errors. The header counts as row 1.

## How the rules work

**Categories.** SpendLens cleans up the description, matches known payees and spelling variants, then tries whole words such as “cafe” or “metro” if there is no exact match. Each payment goes into Food, Travel, Rent, Bills, Shopping or Other. Missing or conflicting clues lead to a **Guessed category** of Food, the most common development category. Totals use integer paise, so they can add up exactly even when a category is wrong.

**Amounts.** SpendLens looks for at least three earlier payments in this file with the same payee name after cleanup. It flags an amount only when it is **greater than 3× the earlier median**. The median is the middle amount in sorted order, or the average of the middle two. Payments at the same instant cannot supply history to each other. Earlier flagged amounts stay in history. Missing names and short histories give **Insufficient history** and no flag.

The checks are independent. A payment can have a guessed category, a flagged amount, both or neither. See the [shared analysis code](src/core/) for the rules used by the browser and local evaluator.

## Privacy

The app reads a selected file in tab memory. It has no upload endpoint or analytics and uses local assets. It does not send or save filenames, contents, errors or results. Replacing the file or leaving the page clears the current analysis. **Reset** clears the file and filters and restores the demo. The [automated browser checks](docs/03-regression.md#privacy-and-build) cover a local production preview.

## Final results

**These numbers belong to commit `4039a10`.** The single held-out run covered 30 synthetic accounts with 5,900 payments, including 134 amounts deliberately increased by the generator. The [review fixes](docs/08-build-story.md), including faster median calculations and a correction to payee matching, came after scoring. The current code has not been rescored on those accounts.

| Measure | Held-out result |
| --- | --- |
| Category accuracy | 5,036 of 5,900 correct (85.36%). Macro-F1 was 0.8109, weighting all six categories equally. |
| Accuracy by payee familiarity | 4,659 of 5,259 correct (88.59%) for payees seen in development. Only 377 of 641 (58.81%) for unfamiliar payees, tying keywords alone. |
| Flag precision | 41 of 45 flags matched planted increases (91.11%). Four were false alarms. |
| Flag recall | 41 of 134 planted increases found (30.60%). The detector missed 93, including 84 with insufficient history. |

**Most planted increases went unflagged.** The detector lacked enough history for 3,237 of 5,900 payments. The simpler rule of flagging everything above ₹2,000.00 caught 67 increases but raised 194 false alarms. These results measure agreement with synthetic labels only. They cannot establish performance on real statements.

See the [evaluation report](docs/07-evaluation.md) for per-seed results, baselines and limitations, or inspect the [captured output](docs/07-test-output.txt) without repeating the run.
