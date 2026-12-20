# SpendLens decision log

Stage 1 records the starting choices. The project rationale is inferred from the brief. The [problem statement](01-understand.md) lists assumptions still to validate.

| Choice | Why | Trade-off |
| --- | --- | --- |
| Build SpendLens | A statement review gives one person a bounded workflow to build, test and demonstrate in about a month. Category totals answer where spending went, and flags point to payments worth checking. | The schedule depends on keeping the import format and first kind of anomaly narrow. |
| Use synthetic data throughout | The project must avoid real bank data. Fictional histories can be published with the repo, reproduced in tests and given known labels. | Results depend on the generator and cannot establish performance on real statements. |
| Report category accuracy and macro-F1 | Accuracy describes the overall share correct. Macro-F1 gives each category equal weight so frequent purchases cannot hide poor results on rare categories. | Rare categories need enough examples to interpret their scores. |
| Limit the MVP to outgoing payments | This keeps the review focused on spending. | Payments to friends for shared expenses are out of scope. |
| Use a rule to flag payments much larger than earlier payments to the same payee | A payee's own history gives a comparison the user can inspect. Only earlier payments count. | Show “insufficient history” without a flag when there are too few earlier payments. Defer large first-payment alerts and model-based detection. |
| Report anomaly precision and recall, prioritizing precision | Fewer false alarms matter most for the MVP. Precision measures how often flags are correct. Recall shows how many planted events we catch. | A stricter rule may miss more unusual payments. |
| Choose the minimum history and amount threshold on validation data | We can compare false alarms and misses while keeping the final test independent. | Freeze both settings before scoring the final test set. |
