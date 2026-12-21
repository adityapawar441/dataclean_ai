# Quality scoring v1

Each metric is a fraction between 0 and 1.

| Metric | Weight | Formula |
| --- | ---: | --- |
| Completeness | 30% | 1 − missing cells / all cells |
| Uniqueness | 25% | 1 − repeated rows after the first / all rows |
| Validity | 25% | 1 − invalid or type-mismatched cells / populated cells subject to a format or type check |
| Consistency | 20% | 1 − cells with spacing or case issues / populated cells |

The score is 100 × the sum of weighted fractions divided by the sum of available weights. Zero denominators remove a metric. No available metrics gives null. Clamp to 0–100 and round once to two decimals. Excellent starts at 90, Good at 75, Fair at 50 and Poor is below 50.

[Analysis rules](analysis-engine.md#profiling-and-findings) define missing markers and exact row matches. All populated cells receive whitespace checks. Each affected cell counts once per metric. Outliers and constant columns carry no penalty. Column scores omit row uniqueness because repeated individual values can be valid.

New runs publish scores with the analysis. The first authenticated read of existing Phase 6 results calculates missing scores from stored profiles and findings, preserving analysis dates.

## Worked example

For the synthetic dirty fixture, completeness is 58/60, uniqueness is 11/12, validity is 45/47 and consistency is 56/58. The weighted result rounds to **95.16 (Excellent)**. Removing its one repeated row yields **96.99**, an improvement of **1.83 percentage points**. Dashboard averages use each version's latest published numeric score and exclude unavailable scores.
