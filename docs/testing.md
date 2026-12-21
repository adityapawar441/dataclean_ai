# Verification

The review uses synthetic CSV fixtures and temporary MongoDB processes with isolated file storage. The tests leave the developer database and upload directory alone.

## Automated checks

| Check | Command | Result |
| --- | --- | --- |
| Unit, API and database suite | `npm test` | 119 tests across 10 suites passed with Node 22.19.0 and MongoDB 8.3.4 on Windows. |
| Static checks | `npm run lint` | Passed with zero warnings. |
| Production client | `npm run build` | Passed. |
| Chromium workflow | `npm run test:browser` | Passed the end-to-end flow and all 88 layout checks. Five screenshots were captured from the synthetic workflow. |
| Production dependency advisory check | `npm audit --omit=dev` | npm reported zero known vulnerabilities during the review. |

The API suite verifies registration and session behavior, cross-account isolation, malformed and oversized CSV rejection, analysis and duplicate counts, cleaning revision conflicts, version preservation, and CSV, JSON and PDF downloads. Parser regressions cover UTF-8 split across chunks, quoted multiline fields, escaped quotes, duplicate headers, unequal field counts and asynchronous cancellation. The Code0 follow-up adds filename boundary checks, MongoDB-backed draft replay, and a duplicate increase assertion against the downloaded PDF text.

To use an installed MongoDB executable, put `mongod` on the PATH or set `MONGOMS_SYSTEM_BINARY` to its full executable path. If neither is present, the harness downloads a binary into the ignored `.cache/mongodb-binaries` directory. A managed sandbox may require permission to start the local processes. The first sandboxed run could start Jest but could not launch MongoDB. The suite passed after using the installed binary with process permission.

## Browser workflow

```sh
npx playwright install chromium
npm run test:browser
```

The command builds the client with a same-origin API URL and starts a fixture-only app on port 5174. Set `BROWSER_TEST_PORT` if that port is occupied. Set `CAPTURE=1` in your shell to regenerate the README images from the synthetic workflow. Run `npm run build` again to restore a build using your normal client environment.

The script exercises registration and cross-tab session updates, account editing, upload and malformed-file feedback, preview and search, analysis, cleaning and revision conflicts, undo and redo, downloads, comparison, restore, and history and report deletion. It checks page overflow on 11 views in two themes at widths of 390, 768, 1280 and 1440 pixels.

## Manual verification

1. Run a fresh install and start both applications. Open `/status` and confirm the database is connected. Register a test-only account and verify sign-out and sign-in.
2. Upload [dirty.csv](../server/tests/fixtures/dirty.csv). Search for `kim@example.org`, run analysis and open a duplicate finding. Confirm it points to the first occurrence. Try a malformed header or short row and read the specific validation message.
3. Deduplicate, undo, redo and save. Compare both versions and confirm the original still includes the duplicate. Open the CSV, JSON and PDF downloads. Restore a version as a copy.
4. Check keyboard focus, dialogs and narrow layouts in your browser. Review the README screenshots and replace any that no longer match the app.
5. Repeat the applicant checks for all three [completed Code0 activities](code0-usage.md) and record your own observations before submitting.

Cross-browser behavior, sustained load and assistive-technology use need manual or dedicated coverage.
