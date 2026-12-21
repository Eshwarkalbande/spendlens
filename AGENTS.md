# Working on SpendLens

Read [the decisions](docs/00-decisions.md), [scope and schema](docs/01-understand.md) and [plan](docs/02-plan.md) before changing behavior. Work on the requested chunk only. See the [documentation index](docs/README.md) and [build story](docs/08-build-story.md) for later decisions and review fixes.

## Commands

Run from the repository root with Node.js 24.4.0 or later in the 24.x series and npm.

- `npm ci` installs the locked dependencies. Commit the lockfile with dependency changes.
- `npm test` runs Node's built-in test runner. Use `node --test tests/generate.test.js` for the output checks alone. Generator tests use separate fixture seeds. The demo, tests and build need no generated study files.
- `npm run generate` writes **all splits**, including held-out accounts, under `data/` and replaces matching files. Do not run it for routine setup or verification.
- `npm run evaluate -- dev` scores the categorizer, anomaly detector and baselines on generated development statements only. The multiplier sweep is exploratory.
- `npm run evaluate -- validation` compares the [precommitted candidates](docs/04-validation-rule.md) on existing validation files only. The [freeze record](docs/06-freeze.md) explains the owner's override.
- `npm run dev` starts Vite with the bundled demo. `npm run build` writes `dist/` for the GitHub Pages path `/spendlens/`. Use `npm exec -- vite preview` to serve that build locally. Run both tests and the build before committing UI changes.

## Layout

- `scripts/` holds account splits, generation and local evaluation.
- `data/<seed>/<split>/statements/` holds one CSV per account. Matching JSON keys live in the adjacent `keys/` folder. Both stay out of Git and the browser.
- `tests/` holds automated checks. Use temporary directories for file tests.
- `docs/` holds the decisions, scope, plan, regression checks, validation and freeze records, final report, captured output and build story.
- `index.html` and `src/main.js` load the page. `src/import.js` limits browser file reads and error previews. `src/transactions.js`, `src/view.js` and `src/style.css` handle presentation. Keep shared, browser-safe analysis in `src/core/`. Only a development statement may go in `samples/`.
- [The Pages workflow](.github/workflows/pages.yml) runs tests and builds on pushes to `master` or manual runs. Only `master` can publish `dist/`.

## Conventions

- Use plain JavaScript ES modules, explicit local file extensions, two spaces, single quotes and no trailing semicolons. Prefer built-in Node APIs and keep dependencies minimal.
- Use integer paise internally. Write INR amounts with two decimals and timestamps with an explicit offset. Keep file I/O separate from deterministic generation and shared analysis.
- Add tests for changed behavior. Run `npm test` before committing and report failures. Make small, focused commits with clear messages. Leave unrelated edits alone.

## Data and evaluation rules

- Use synthetic data only, including examples, fixtures and screenshots. Never copy real bank details, account numbers or UPI handles. Include only outgoing purchases and bills. Exclude shared-expense transfers.
- Process selected files entirely in browser memory. Never send or persist filenames, contents, errors or results. Keep them out of logs and URLs. Use local assets, no analytics and no upload endpoint. Clear state on reset, replacement or exit.
- Keep the five-column CSV separate from all labels and generator metadata. Node may read local synthetic files for evaluation. Join answers only after prediction by file and `transaction_id`.
- Keep whole accounts in one split. Develop rules and pick the sample on `dev`. Reserve tuning for `validation`. Preserve held-out names, templates and injection patterns.
- **Final scoring is complete.** The [published numbers](docs/07-evaluation.md) belong to the single run at `4039a10`. Review fixes came later. Use the [captured output](docs/07-test-output.txt) to check the report. Do not repeat the held-out run or tune from its results.
- Never invent metrics. Report only measured synthetic results, with counts and limitations. Flagging a payment for review makes no claim about fraud.
