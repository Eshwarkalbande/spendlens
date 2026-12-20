# SpendLens

SpendLens uses fictional outgoing INR payments to explore statement review. This first build generates synthetic data and tests it. The browser app and analysis rules are still planned.

## Run locally

Use Node.js 24 and npm from the repository root.

```sh
npm ci
npm run generate
npm test
```

Tests also work without generating files first. The generator replaces its named outputs on each run. The three fixed seeds in [scripts/accounts.js](scripts/accounts.js) each produce six months of payments for 30 development, 10 validation and 10 test accounts.

## Find a statement

Start with [the CSV format](docs/01-understand.md#synthetic-statement) and this development pair after generation.

- `data/1709/dev/statements/account-01.csv` contains only the five statement fields.
- `data/1709/dev/keys/account-01.json` contains the true category, anomaly status, reason, original INR amount and underlying payee for each transaction.

Match files by seed, split and account, then join on `transaction_id` within that pair. Only synthetic statement CSVs belong in the future file picker. Keep the keys local for evaluation. The entire `data/` directory is ignored by Git.
