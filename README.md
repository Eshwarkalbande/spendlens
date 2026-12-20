# SpendLens

SpendLens generates and validates synthetic statements of outgoing INR payments. The browser app and analysis rules are still planned.

## Run locally

Use Node.js 24 and npm from the repository root.

```sh
npm ci
npm run generate
npm test
```

Tests also work without generating files first. The generator replaces its named outputs on each run. The three fixed seeds in [scripts/accounts.js](scripts/accounts.js) each produce six months of payments for 30 development, 10 validation and 10 test accounts.

## Find a statement

The [demo CSV](samples/demo.csv) is a complete development statement. See the [CSV format](docs/01-understand.md#synthetic-statement). After generation, its source files are available locally.

- `data/4211/dev/statements/account-16.csv` contains only the five statement fields.
- `data/4211/dev/keys/account-16.json` contains the true category, anomaly status, reason, original INR amount and underlying payee for each transaction.

Match files by seed, split and account, then join on `transaction_id` within that pair. Only synthetic statement CSVs belong in the future file picker. Keep the keys local for evaluation. The entire `data/` directory is ignored by Git.

## Validate a statement

Import `parseStatement` from [src/core/parse-statement.js](src/core/parse-statement.js) in Node or the browser. Pass file bytes (`readFileSync(path)` or `await file.arrayBuffer()`) for strict UTF-8 validation. Already decoded strings also work.

Success returns `{ ok: true, transactions }` in file order with `amount_paise` replacing `amount_inr`. Failure returns only `{ ok: false, errors }`. Each error has a row, field and message. The header is row 1. Quoted multiline values stay within one record. Trailing blank lines are ignored.
