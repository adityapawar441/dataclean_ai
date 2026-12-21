# Code0 development activities

Three read-only CodeZero Chat reviews ran in the DataClean public-review workspace on 21 December 2026, using Copilot as the selected provider. Code0 supplied the findings below. Codex checked the source and implemented the regression tests. The session titles identify the original conversations in the extension.

The [submission file](../CODE0_SUBMISSION.md#code0-evidence-images) includes three images rendered from the saved Code0 session transcripts. They show the actual findings; they are not extension UI screenshots.

## 1. CSV filename validation

- **Problem** — The shared filename validator had tests for forward slashes and extensions. The exact length boundary and other invalid characters lacked coverage.
- **Code0 assistance** — In **CSV Filename Validation Test Gap**, Code0 traced the validator to both the upload page and Multer. It pointed out missing tests for names of 255 and 256 characters, backslashes, colons and embedded newlines.
- **Implemented** — Added shared-parser cases for the character and length rules, a multipart test that rejects a 256-character filename without leaving a file, and browser checks for overlong names and embedded newlines. The newline case exposed an incorrect extension message, so the shared validator now checks invalid characters before checking the suffix.
- **Verified outcome** — The shared validator accepts 255 characters and rejects 256 characters and embedded control characters. The multipart API returned HTTP 400 for 256 characters and left its temporary storage empty. Chromium showed the invalid-filename error for both an overlong name and an embedded newline.
- **Applicant verification** — Run `npm test --workspace server -- --runTestsByPath tests/csv.test.js tests/datasets.test.js` and `npm run test:browser`. Explain where the browser and the API surface the validation error.

## 2. Missing-value fills and draft replay

- **Problem** — Unit tests checked modern and legacy mode fills via the transformation function. They left the MongoDB-backed draft replay path untested for this distinction.
- **Code0 assistance** — In **Mode Fill Persistence and Replay Gap**, Code0 traced the `validateCandidates` flag from a new draft operation through replay. It recommended a fixture where invalid values outnumber a valid email and a legacy step without the flag.
- **Implemented** — Added an API test that applies the mode fill, reads the stored draft, then checks undo and redo. It removes the flag in the isolated database to simulate a legacy draft and verifies the earlier result still replays.
- **Verified outcome** — Apply, reload and redo filled the blank with `cal@example.org`. Undo returned the blank. The simulated legacy draft reloaded with `broken`.
- **Applicant verification** — Run `npm test --workspace server -- --runTestsByPath tests/cleaning.test.js`. Follow the flag from `workspace.js` to `operations.js` and explain why a legacy draft still fills with `broken` while a new draft chooses `cal@example.org`.

## 3. Duplicate counts in comparison PDFs

- **Problem** — The existing suite checked that the comparison endpoint reported a signed duplicate reduction and that the PDF downloaded. It did not check the displayed comparison text when duplicate counts went up.
- **Code0 assistance** — In **Review Duplicate PDF Regression Coverage**, Code0 traced duplicate references, row lineage and the PDF formatter. It proposed a saved copy whose duplicates increase from one to three, with `-2` in the comparison data and `2 more` in the PDF.
- **Implemented** — Added an API test that edits and saves a copy, compares it against the original, downloads its PDF, and reads jsPDF's compressed page text. It checks the duplicate summary and the comparison row without adding dependencies.
- **Verified outcome** — The comparison returned `duplicateReduction: -2`, and the downloaded report rendered `Duplicates | 1 | 3 | 2 more` and the three-duplicate summary.
- **Applicant verification** — Run `npm test --workspace server -- --runTestsByPath tests/library.test.js`. Upload a one-column CSV with values `Ada, Ada, Ben, Cal` on separate rows, change Ben and Cal to Ada, then save and compare. Open the PDF and inspect the row for **Duplicates**.

