# Working on SpendLens

Read [the decisions](docs/00-decisions.md), [scope and schema](docs/01-understand.md) and [plan](docs/02-plan.md) before changing behavior. Work on the requested chunk only.

## Commands

Run from the repository root with Node.js 24.4.0 or later in the 24.x series and npm.

- `npm ci` installs the locked dependencies. Commit the lockfile with dependency changes.
- `npm run generate` writes the fixed synthetic datasets under `data/`. Reruns replace the matching files.
- `npm test` runs Node's built-in test runner. Use `node --test tests/generate.test.js` for the output checks alone.
- `npm run evaluate -- dev` scores the categorizer, anomaly detector and baselines on generated development statements only. The multiplier sweep is exploratory.
- `npm run evaluate -- validation` compares the [precommitted candidates](docs/04-validation-rule.md) on validation only. See the [freeze record](docs/06-freeze.md) for the owner's override and the separate final scoring command.
- `npm run dev` starts Vite with the bundled demo. `npm run build` targets the GitHub Pages path `/spendlens/`. Run both tests and the build before committing UI changes.

## Layout

- `scripts/` holds account splits, generation and local evaluation.
- `data/<seed>/<split>/statements/` holds one CSV per account. Matching JSON keys live in the adjacent `keys/` folder. Both stay out of Git and the browser.
- `tests/` holds automated checks. Use temporary directories for file tests.
- `docs/` holds the project decisions, scope, plan and future evaluation report.
- `index.html` and `src/main.js` load the page. `src/transactions.js`, `src/view.js` and `src/style.css` handle presentation. Keep shared, browser-safe analysis in `src/core/`. Only a development statement may go in `samples/`.
- Future workflows in `.github/workflows/` should test, build and publish only `dist/`.

## Conventions

- Use plain JavaScript ES modules, explicit local file extensions, two spaces, single quotes and no trailing semicolons. Prefer built-in Node APIs and keep dependencies minimal.
- Use integer paise internally. Write INR amounts with two decimals and timestamps with an explicit offset. Keep file I/O separate from deterministic generation and shared analysis.
- Add tests for changed behavior. Run `npm test` before committing and report failures. Make small, focused commits with clear messages. Leave unrelated edits alone.

## Data and evaluation rules

- Use synthetic data only, including examples, fixtures and screenshots. Never copy real bank details, account numbers or UPI handles. Include only outgoing purchases and bills. Exclude shared-expense transfers.
- Process selected files entirely in browser memory. Never send or persist filenames, contents, errors or results. Keep them out of logs and URLs. Use local assets, no analytics and no upload endpoint. Clear state on reset, replacement or exit.
- Keep the five-column CSV separate from all labels and generator metadata. Node may read local synthetic files for evaluation. Join answers only after prediction by file and `transaction_id`.
- Keep whole accounts in one split. Develop rules and pick the sample on `dev`. Tune on `validation`. Freeze seeds, generation, rules and settings before final test scoring. Preserve held-out names, templates and injection patterns.
- Never invent metrics. Report only measured synthetic results, with counts and limitations. Flagging a payment for review makes no claim about fraud.
