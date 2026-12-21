# SpendLens documentation

Start with the [project README](../README.md) to run the [demo statement](../samples/demo.csv). The [build story](08-build-story.md) follows stages 1–6 and explains the owner’s validation override and the fixes made after scoring.

## Project records

| Record | What it covers |
| --- | --- |
| [Decisions](00-decisions.md) | Original scope, design choices and trade-offs. |
| [Problem and schema](01-understand.md) | Fictional users, payment scope, five CSV fields and evaluation goals. |
| [Implementation plan](02-plan.md) | Proposed architecture, account splits and release checks. |
| [Local regression checks](03-regression.md) | Automated browser checks for totals, file handling, privacy and keyboard use, with limits. |
| [Selection rule](04-validation-rule.md) | Candidates, eligibility requirements and tie-breaks committed before validation. |
| [Validation results](05-validation-results.md) | Candidate results and the original precision-first selection. |
| [Freeze record](06-freeze.md) | Owner override, fixed settings, generator revision and scoring procedure. |
| [Final evaluation](07-evaluation.md) | Results for commit `4039a10`, including missed increases, unfamiliar payees and the input verification limitation. |
| [Captured output](07-test-output.txt) | Original console output from the single held-out run. |

The early documents describe plans and assumptions at the time. Final scoring is complete. Use the report and captured output to check the published results. The review fixes came later.

## Code and maintenance

- [Browser entry point](../src/main.js) and [shared analysis](../src/core/) handle the demo, CSV validation, categories, flags and totals.
- [Account assignments](../scripts/accounts.js), [generation](../scripts/generate.js) and [evaluation](../scripts/evaluate.js) run locally in Node. The generator writes every split and replaces matching files. The demo, automated tests and build work without those files.
- [Contributor instructions](../AGENTS.md) cover commands, data boundaries and the [automated tests](../tests/).
