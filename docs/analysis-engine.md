# Analysis engine

## Input and type inference

The browser and API use [the shared parser](../shared/csv.mjs). It decodes UTF-8 incrementally, respects quoted line breaks and escaped quotes, detects comma, tab or semicolon separators outside header quotes, and rejects duplicate or blank headers and inconsistent row widths. Blank physical lines are skipped. A quoted empty field represents a missing value.

The first 1,000 rows inform type inference. Blank, null and N/A markers are excluded. Integer and decimal observations combine when decimals occur. Finite values in scientific notation such as `1e3` and `2.5E-4` count as decimals. A type requires at least 80% support, otherwise the label is Mixed. No populated observations gives Empty. Identifier headers and leading zeros protect numeric-looking strings. Samples guide validation and never rewrite source data.

## Profiling and findings

The engine reads the CSV twice with the shared parser. Both passes check the column names, column count and row count against the upload. The first pass profiles all records using the types suggested at import. The second identifies individual findings. Record numbers start at 1 after the header, even when a quoted value spans several physical lines.

| Category | Rule |
| --- | --- |
| Missing values | Blank or whitespace-only cells, `null` and `n/a` after trimming, ignoring case. Zero and false are populated. Missing values skip further cell checks. |
| Duplicate rows | Compare the full ordered array of parsed strings before trimming or changing case. Each repeat identifies the first matching row. |
| Invalid formats | Recognized email, date, URL and numeric headers take precedence over conflicting sample types. Otherwise the inferred type guides validation. Dates must match YYYY-MM-DD and survive a calendar round trip. URLs must use HTTP or HTTPS. |
| Type mismatches | Boolean columns accept yes, no, true or false, ignoring case. Integer columns require signed or unsigned whole digits. In numeric columns, unreadable text containing digits is a format error. |
| Text inconsistencies | Flag outer whitespace or repeated spaces and tabs. For String, Boolean and Mixed columns, compare case variants with the most frequent spelling, breaking ties by first occurrence. |
| Numeric outliers | With at least four numeric observations, flag valid values strictly outside the interval from Q1 − 1.5 × IQR to Q3 + 1.5 × IQR. Quartiles use linear interpolation. |
| Constant columns | One warning for a column with exactly one distinct populated value. All-missing columns have no constant warning. |

The first four categories are errors. The others are warnings. A row with several findings contributes once to `affectedRows`. Constant warnings carry a null row and do not affect that count. The dashboard counts all findings, including separate whitespace and capitalization warnings on the same cell.

Profiles exclude missing values from distinct counts and frequencies. They use trimmed, case-sensitive strings and retain the five most common values, clipped to 120 characters for display. Missing percentages use every data row. Numeric statistics use finite numeric observations and population standard deviation. Undefined statistics are null. Header-based format checks and the import sample are heuristics, so the user should review findings before making changes.

The draft offers mean and median only when each selected column has numeric observations. Mode requires a populated value in each column. A completely empty column needs a custom value. For formatted fields such as URLs, the case suggestion opens the individual cell so the user can review case-sensitive text.


## Reproduction

Upload [dirty.csv](../server/tests/fixtures/dirty.csv) and analyze it. The 12 records yield two missing cells, one duplicate, two invalid formats, two text inconsistencies and one numeric outlier. The outlier contributes a warning without changing the [quality score](quality-scoring.md). See [engine code](../server/src/services/analysis/engine.js) and [fixture tests](../server/tests/library.test.js).
