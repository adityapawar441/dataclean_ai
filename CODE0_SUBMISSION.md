# Code0 development experience

DataClean AI was reviewed in the CodeZero VS Code extension on 21 December 2026. Three read-only Code0 Chat sessions used the selected Copilot provider. Code0 identified the gaps below. Codex implemented the changes and ran the checks. The session titles remain available in the extension, and [the detailed activity log](docs/code0-usage.md) records each finding.

## Code0 evidence images

These images render excerpts from the saved Code0 session logs. They are genuine transcript evidence, not screenshots of the VS Code extension UI. The session IDs in each image let the applicant open the original conversations in Code0.

| CSV validation | Mode fill replay | PDF duplicate coverage |
| --- | --- | --- |
| [![Code0 CSV validation session](docs/screenshots/code0-csv-validation.png)](docs/screenshots/code0-csv-validation.png) | [![Code0 mode fill session](docs/screenshots/code0-mode-fill.png)](docs/screenshots/code0-mode-fill.png) | [![Code0 PDF duplicate session](docs/screenshots/code0-pdf-duplicates.png)](docs/screenshots/code0-pdf-duplicates.png) |

| Code0 session and problem | Assistance and implemented solution | Observed outcome | Independent check for the applicant |
| --- | --- | --- | --- |
| **CSV Filename Validation Test Gap**. Filename boundary and invalid-character cases lacked coverage. | Code0 traced the shared validator through browser selection and Express upload. Tests now cover 255- and 256-character names, slashes, colons and newlines. The validator now reports an invalid filename for embedded newlines. | The multipart API returned HTTP 400 without retaining an upload. Chromium displayed the invalid-filename message for overlong and newline-containing names. | Run `npm test --workspace server -- --runTestsByPath tests/csv.test.js tests/datasets.test.js` and `npm run test:browser`. Inspect `shared/csv.mjs`, `client/src/pages/UploadPage.jsx` and `server/src/middleware/upload.js`. |
| **Mode Fill Persistence and Replay Gap**. The stored cleaning draft path lacked a regression test for valid mode fills and older drafts. | Code0 traced the `validateCandidates` flag through the cleaning service. An API test now applies, reloads, undoes and redoes a fill, then simulates a legacy step without the flag. | The new draft filled a blank with `cal@example.org` while excluding invalid emails. The simulated legacy draft replayed its earlier `broken` value. | Run `npm test --workspace server -- --runTestsByPath tests/cleaning.test.js`. Explain how `server/src/services/cleaning/workspace.js` passes the flag to `operations.js`. |
| **Review Duplicate PDF Regression Coverage**. Tests checked PDF creation without checking comparison text when duplicates increased. | Code0 traced original row references, saved copies and the PDF formatter. A test now edits and saves a copy, downloads its comparison PDF and checks the rendered text. | The comparison returned `duplicateReduction: -2`. The PDF displayed `Duplicates | 1 | 3 | 2 more` and a three-duplicate summary. | Run `npm test --workspace server -- --runTestsByPath tests/library.test.js`. Compare a sample with values `Ada, Ada, Ben, Cal` after changing Ben and Cal to Ada, then read the PDF. |

The full verification passed 119 Jest tests in 10 suites, the Chromium workflow with 88 layout checks, lint and the production build. See [testing results](docs/testing.md). The applicant should repeat the independent checks and record their own observations before submitting. An earlier Code0 attempt stopped at provider sign-in and is excluded from these three activities.
