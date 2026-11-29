# Pinned tabular statistical profile candidate

Scope: exact descriptive statistics of a restricted TSV source (up to 4,096 unique rows), two groups, one explicitly matching measurement-condition identifier, bounded decimal values and an explicit declared outcome support. Outputs include exact rational mean, median, sample variance, missing fraction, complete-case group difference, and worst-case missing-outcome mean-difference bounds. Each value points back to the exact source-text offsets. The independent Python replay uses fractions and centered squared deviations, and rejects changed claims or locators.

The complete-case difference is not a treatment effect. Worst-case bounds are conditional on the asserted support and recorded rows, not a population confidence interval. The system does not infer randomization, representativeness, absence of confounding, instrument calibration or missingness mechanism. A measurement-condition label can be false or incomplete; the source pin proves byte integrity, not truth. Mixed conditions and unsupported data dialects fail closed.

No general PDF table extraction, full causal engine, product UI, or release acceptance is claimed. The module is a bounded reusable component for the finance/engineering journeys.
