# SpendLens decision log

## Stage 1 · Scope and evaluation

The project rationale is inferred from the brief. The [problem statement](01-understand.md) lists assumptions still to validate.

| Choice | Why | Trade-off |
| --- | --- | --- |
| Build SpendLens | A statement review gives one person a bounded workflow to build, test and demonstrate in about a month. Category totals answer where spending went, and flags point to payments worth checking. | The schedule depends on keeping the import format and first kind of anomaly narrow. |
| Use synthetic data throughout | The project must avoid real bank data. Fictional histories can be published with the repo, reproduced in tests and given known labels. | Results depend on the generator and cannot establish performance on real statements. |
| Report category accuracy and macro-F1 | Accuracy describes the overall share correct. Macro-F1 gives each category equal weight so frequent purchases cannot hide poor results on rare categories. | Rare categories need enough examples to interpret their scores. |
| Limit the MVP to outgoing payments | This keeps the review focused on spending. | Payments to friends for shared expenses are out of scope. |
| Use a rule to flag payments much larger than earlier payments to the same payee | A payee's own history gives a comparison the user can inspect. Only earlier payments count. | Show “insufficient history” without a flag when there are too few earlier payments. Defer large first-payment alerts and model-based detection. |
| Report anomaly precision and recall, prioritizing precision | Fewer false alarms matter most for the MVP. Precision measures how often flags are correct. Recall shows how many planted events we catch. | A stricter rule may miss more unusual payments. |
| Choose the minimum history and amount threshold on validation data | We can compare false alarms and misses while keeping the final test independent. | Freeze both settings before scoring the final test set. |

## Stage 2 · Implementation plan

The [month plan](02-plan.md) describes the proposed runs, checks and release schedule. Split sizes and candidate cutoffs are starting points. No evaluation has run yet.

| Choice | Why | Trade-off |
| --- | --- | --- |
| Keep synthetic CSVs in browser memory only | Files, names, contents and results must never leave the browser. Bundle the example and all assets locally. | Reloading clears the review. If the privacy check fails, publish only the example until fixed. |
| Share plain JavaScript between the page and Node 24 | Node and npm work here. One implementation keeps local scoring consistent with the demo. | Use a small Vite build to bundle Papa Parse and the page. Keep the interface to one screen. |
| Categorize with payee and keyword rules from development data | Each suggestion has a visible reason and requires no training service. | Mark ambiguous guesses for review and include them in scoring. New names may lower accuracy. |
| Compare each amount with a multiple of the payee's earlier median | A single large payment has less influence on the median than on the mean. The comparison is easy to explain. | Variable bills and missed aliases can still produce errors. Tune the multiplier and history count on validation only. |
| Split whole accounts before developing rules | Keep related histories together and reserve unseen names and templates for the final test. | Check category and injection counts across seeds before freezing the evaluation. |
| Publish the static build on [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) | The planned public GitHub repo qualifies for free hosting. | Check project-relative asset paths on the live site. A second static host is the fallback. |
