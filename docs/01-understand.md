# SpendLens · Stage 1 · Understand the problem

Someone reviewing a month of UPI and bank payments wants to answer two questions. **Where did my money go? Which payments deserve a second look?** A statement lists payees and amounts, but a payee name can be hard to interpret. Sorting by amount also puts a familiar rent payment above a smaller, unexpected charge.

SpendLens should turn a synthetic statement into a spending breakdown and a short list of payments to review. A flag means the payment looks unusual in context. It says nothing about whether the payment was authorized.

The project constraints are a solo build in about a month, synthetic data only, and a public GitHub repository with tests and a live demo. The user stories and data design are **working assumptions**. The confirmed MVP decisions appear at the end. We have no user interviews, measured results or agreed numeric targets yet.

## Who might use it?

These are fictional examples of the people we think might benefit.

- **Asha, a student sharing a flat**, buys lunch and pays for rides by UPI. At month end she has to remember which cryptic payee names mean food and which mean travel. She wants category totals and a way to inspect the rows behind them. A confident guess about an unfamiliar payee would make her distrust the totals.
- **Kabir, a salaried renter**, pays rent and utilities from the same account he uses for everyday purchases. His largest payment is usually rent. He wants to see when a familiar bill jumps unexpectedly, and he wants to know why it was flagged before digging through past statements.

## Proposed MVP

| Include | Defer |
| --- | --- |
| Load a bundled synthetic example or upload a synthetic CSV in the documented format. Explain invalid rows and stop before showing misleading totals. | Live accounts, real statements, bank-specific importers, PDFs and screenshots. |
| Give each payment one category. Show totals and let the user inspect the contributing transactions. | Budgets, forecasts, manual rule editors and learning from corrections. |
| Flag unusually large payments relative to earlier payments to the same payee. Show the current amount and the history behind the flag. | Fraud detection, duplicate detection, changes in spending frequency and real-time alerts. |
| Publish a reproducible demo, setup instructions, tests and evaluation results on synthetic data. | Logins, saved statements, multi-account analysis and a production service. |

**Proposed boundary for the public demo.** Make the bundled example the default, clearly request synthetic files only, process uploads in the browser and discard them when the page closes. Verify that file contents stay local before publishing. If local processing proves impractical, revisit the upload design before deployment.

## Synthetic statement

Assume one fictional account per file, INR only, with completed outgoing purchases and bill payments. Incoming credits, refunds, reversals and transfers between a person's own accounts are outside this first format. A CSV cannot reliably establish payment purpose from a bare name, so the generator should include ambiguous cases.

Use UTF-8 with a header. All fields are required. Reject missing fields, duplicate transaction IDs, invalid timestamps, and nonpositive or malformed amounts. Identify the row and field that need attention.

| Column | Meaning |
| --- | --- |
| `transaction_id` | Opaque text unique within the file. Used to match predictions to labels. |
| `timestamp` | ISO 8601 date and time with an explicit offset. Use Indian local time in generated examples. |
| `description` | Fictional statement text containing a payee name or alias. It may include punctuation, abbreviations or a reference. |
| `channel` | Payment channel, initially `UPI`, `CARD` or `NEFT`. |
| `amount_inr` | Positive decimal rupee amount with two decimal places, no currency symbol or grouping commas. |

The rows and amounts below are invented solely to illustrate the format. They do not estimate typical spending or define a cutoff.

```csv
transaction_id,timestamp,description,channel,amount_inr
tx_km,2026-04-03T09:15:00+05:30,UPI/Glowgrid Power,UPI,840.00
tx_rp,2026-04-04T13:21:00+05:30,"Mint Kite Cafe, Kiosk",CARD,175.00
tx_vd,2026-05-03T09:18:00+05:30,UPI/GLOWGRID PWR,UPI,810.00
tx_fa,2026-05-05T10:00:00+05:30,NEFT/Blue Arch Rent,NEFT,18000.00
tx_jn,2026-06-03T09:12:00+05:30,UPI/Glowgrid Power,UPI,3450.00
```

The intended categories are **Food** (groceries and meals), **Travel** (transport and fares), **Rent** (housing rent), **Bills** (utilities and recurring services), **Shopping** (other retail purchases) and **Other** (remaining spending). Label by the simulated purpose. A grocery purchase stays Food even if the statement shows only a name. Other is a real category, so an uncertain prediction should be shown separately as uncertain if we add that feature.

## How to generate and label the data

1. **Create fictional histories.** Choose a reproducible random seed. Give each account its own recurring commitments, favourite merchants, payment channels and irregular purchases. Vary paydays, weekends, timing, amounts and category mix. Include both regular high rent and occasional legitimate large purchases.
2. **Record the purpose before writing statement text.** Choose the category and underlying fictional payee for each event. Render the same payee in several ways and allow similar names across categories. Include typos, missing merchant hints and inconsistent casing. Never copy real statements, account numbers or UPI handles.
3. **Inject known surprises.** Start with ordinary payments. For selected payments with sufficient prior payee history, replace the planned amount with an unusually high one for that account and payee. Vary the size of the increase. Preserve the original amount for audit. Apply the same text and ID generation to both kinds of row.
4. **Keep an answer key outside the upload.** Join by file and `transaction_id`. Store the true category, `is_anomaly`, reason, original amount and underlying payee. Mark injected events true and untouched events false. No label, generator metadata or hidden payee ID goes to the predictor. The detector must work from the visible statement and earlier rows alone.
5. **Review the labels.** Check timelines by hand for implausible injections and ordinary events that look equally surprising. Revise the generator and regenerate before freezing the test set. The labels measure recovery of planted events. They cannot establish what a person would actually find concerning.

For example, suppose the generator deliberately raised the June Glowgrid bill in the excerpt. Then `tx_jn` is **Bills, flagged in the answer key**, while the larger scheduled rent `tx_fa` is **Rent, ordinary**. Without the generation record we couldn't infer those labels from the amounts alone. The excerpt is only a slice of a history.

## How we'll know whether it works

**Test the workflow first.** A user should be able to load the sample, trace a total to its payments and understand a flag. Automated tests should check CSV validation, that category totals add up to the input amount, and that changing a later payment cannot change an earlier flag.

**Keep evaluation independent.** Use separate fictional accounts for development, validation and final testing. Hold back some payee names and description templates for testing. Keep variants of the same generated history together. Process each file in time order. Use validation data to choose thresholds and history requirements, then freeze them before scoring the held-out set. Compare with simple baselines such as always picking the most common development category and flagging by amount alone.

| Measure | Calculation | What it tells us |
| --- | --- | --- |
| Category accuracy | Correctly categorized rows divided by all scored rows | How often a payment gets the right label overall. |
| Category macro-F1 | Compute F1 for each category as the harmonic mean of its precision and recall, then average equally across categories | Whether uncommon categories such as Rent are handled well even when Food dominates the file. |
| Anomaly precision | Correctly flagged injections divided by all flags | How often a user reviewing a flag would find a planted surprise. |
| Anomaly recall | Correctly flagged injections divided by all injections | How many planted surprises the tool catches. |

Also show category counts, per-category scores, a confusion matrix, and counts of true flags, false flags and missed injections. Show how often history was insufficient. In that case, display “insufficient history” and count the row as unflagged in end-to-end scoring. A missed injection still counts as a miss.

Report undefined metrics explicitly. For example, precision is undefined with no flags and recall is undefined with no injections. If a category has no test examples, mark the coverage gap and rebuild the evaluation set before claiming a full macro-F1. If a represented category is never predicted, its F1 is zero.

**Prioritize anomaly precision.** On validation data, favour settings that reduce false alarms and check how many planted events they miss. Report both precision and recall. Compare results with the baselines across several seeds and inspect errors. No numeric target has been agreed.

## Risks and checks

| Risk | How to check or reduce it |
| --- | --- |
| Clean text or repeated templates inflate category scores. | Compare familiar and unseen payees, inspect mistakes on noisy descriptions and keep label hints out of IDs. |
| Too few anomalies make precision or recall unstable. | Publish raw counts and variation across seeds. Generate more independent histories and keep an anomaly-heavy stress test separate from the main evaluation. |
| The detector learns an artificial injection rule. | Vary injection sizes, include large ordinary payments and test a held-out pattern. Avoid using the detector's threshold to create labels. |
| Short histories or changing aliases hide useful comparisons. | Measure coverage and review cases where the same payee appears under different names. |
| A public upload box attracts real statements. | Lead with the sample, state the synthetic-only scope beside the upload control and test that no transaction content is transmitted. |
| Synthetic results overstate usefulness. | Describe the generator and its limitations in the demo. Make no accuracy claims about real bank statements. |

## Confirmed MVP decisions

- **Unusual payments.** Use a rule to flag a payment only when it is much larger than usual for that same payee. Compare it only with payments made earlier to that payee. For new payees and anyone below the minimum history requirement, show “insufficient history” and leave the payment unflagged, regardless of amount. Defer alerts for large first payments and model-based detection.
- **Transaction scope.** Include outgoing payments only. Exclude payments to friends for shared expenses.
- **False alarms and tuning.** Prioritize precision over recall to limit false alarms, and report both metrics. Choose the minimum number of earlier payments and the amount threshold on validation data. Freeze both before evaluating on the final test set.

The [decision log](00-decisions.md) records the rationale for starting here.
