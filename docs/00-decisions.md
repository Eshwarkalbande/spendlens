# SpendLens decision log

Stage 1 records the starting choices. The project rationale is inferred from the brief. The [problem statement](01-understand.md) lists assumptions still to validate.

| Choice | Why | Trade-off |
| --- | --- | --- |
| Build SpendLens | A statement review gives one person a bounded workflow to build, test and demonstrate in about a month. Category totals answer where spending went, and flags point to payments worth checking. | The schedule depends on keeping the import format and first kind of anomaly narrow. |
| Use synthetic data throughout | The project must avoid real bank data. Fictional histories can be published with the repo, reproduced in tests and given known labels. | Results depend on the generator and cannot establish performance on real statements. |
| Report category accuracy and macro-F1 | Accuracy describes the overall share correct. Macro-F1 gives each category equal weight so frequent purchases cannot hide poor results on rare categories. | Rare categories need enough examples to interpret their scores. |
| Report anomaly precision and recall | Precision measures how often flags are correct. Recall measures how many planted events are found. With rare events, flagging nothing can give high accuracy while missing every anomaly. | The preferred balance between false alarms and misses is still open. |
