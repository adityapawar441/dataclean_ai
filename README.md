# DataClean AI — CSV quality analysis and cleaning

DataClean AI is a MERN application for finding, correcting and documenting data quality problems in CSV files. It keeps the original upload intact and gives each saved result its own analysis, history and downloadable report.

[Setup](#run-locally) · [Demo](#demo-and-screenshots) · [API](#backend-api) · [Tests](docs/testing.md) · [Code0 submission](CODE0_SUBMISSION.md)

![DataClean dashboard populated from the synthetic orders workflow](docs/screenshots/dashboard-1440-light.png)

## Problem and solution

Missing values, repeated records, invalid dates and inconsistent labels can distort a summary. Manual spreadsheet edits make it hard to explain what changed. DataClean links each finding to its row or column, previews changes before saving and compares versions with the same scoring rules.

## Features

- Upload and preview CSVs with validated headers, inferred column types and searchable records.
- Find missing values, duplicate rows, invalid formats, inconsistent values and numeric outliers. Review column profiles, issue filters and the quality score breakdown.
- Edit cells or apply bulk fixes with undo and redo. Save cleaned copies and compare them with previous versions.
- Review dashboard trends and activity history, restore a version as a separate copy and export CSV, JSON or PDF.

## Demo and screenshots

1. Register or sign in. Open **Upload Dataset**, choose [dirty.csv](server/tests/fixtures/dirty.csv), check the preview and upload it.
2. Select **Analyze Dataset**. Inspect the issue list, column profiles, score breakdown, heatmap and recommendations.
3. Open **Clean Dataset**. Review highlights, edit cells or choose a bulk action. Confirm **Remove duplicates**, try undo and redo, then save a cleaned version.
4. **Compare versions** shows the removed record and the score change from 95.16 to 96.99. Download the comparison PDF. Restore a previous version as a separate copy from **Activity History**.
5. Search datasets, filter the dashboard by date, review past analyses, export CSV or JSON and view saved PDFs in **Reports**.

The Chromium captures use a temporary account and the synthetic fixture named Orders.csv. No live account or hosted demo is required.

| Analysis in dark mode | Editable cleaning draft |
| --- | --- |
| [![Quality overview](docs/screenshots/quality-1280-dark.png)](docs/screenshots/quality-1280-dark.png) | [![Cleaning tools](docs/screenshots/cleaning-1280-light.png)](docs/screenshots/cleaning-1280-light.png) |

[Tablet comparison](docs/screenshots/comparison-768-light.png) · [Mobile reports](docs/screenshots/reports-390-dark.png)

## Technology and architecture

React 19, Vite, Tailwind CSS, React Router, Axios and Recharts provide the client. Node.js, Express 5, Mongoose and MongoDB serve the application. Papa Parse handles CSV fields, Multer receives uploads, Zod validates requests, bcryptjs hashes passwords, and jsPDF with AutoTable generates reports. Jest and Supertest exercise the backend.

```mermaid
flowchart LR
  A[React workspace] -->|Cookie and JSON or multipart| B[Express API]
  A --> P[Shared CSV parser]
  B --> C[Session and ownership checks]
  C --> D[Dataset and version services]
  D --> P
  D --> E[Analysis and scoring]
  D --> F[Cleaning and comparison]
  F --> E
  D --> G[CSV, JSON and PDF]
  D <--> H[(Private CSV files)]
  C <--> I[(MongoDB)]
  E --> I
  G <--> I
```

```text
client/src/       pages, components, routes, hooks, theme and API client
server/src/       config, routes, middleware, controllers, validators and models
  services/       analysis, cleaning, reports, exports, scoring and versions
server/tests/     Jest, Supertest, browser workflow and synthetic fixtures
shared/           CSV parser used by both applications
docs/             architecture, algorithms, results, screenshots and evidence
```

| MongoDB model | Purpose and relationships |
| --- | --- |
| User | Unique email, public profile, private bcrypt hash and session version |
| Dataset | Owner, private file reference, columns, current analysis, scores, draft revision, parent and stable identifiers |
| Analysis | One run per dataset analysis, with timestamps, metrics, column profiles and calculation version |
| Issue | One finding linked to owner, dataset and run, with severity and record or column coordinates |
| Report | Owner, versions, runs, generation time, score, report kind and private PDF bytes |

See [architecture and recovery](docs/architecture.md) for locking, indexes and storage boundaries.

## Run locally

Use Node.js 22.12 or later, npm and a running MongoDB instance. Open PowerShell in the repository root. These commands initialize absent environment files and preserve existing ones.

```powershell
npm.cmd ci
if (!(Test-Path client/.env)) { Copy-Item client/.env.example client/.env }
if (!(Test-Path server/.env)) {
  node -e "const fs=require('node:fs'),key=require('node:crypto').randomBytes(48).toString('hex'); fs.writeFileSync('server/.env',fs.readFileSync('server/.env.example','utf8').replace('JWT_SECRET=','JWT_SECRET='+key),{flag:'wx'})"
}
Get-Service MongoDB
npm.cmd run dev
```

If the local Windows service is stopped, run `Start-Service MongoDB` in an elevated PowerShell. For another MongoDB installation, set `MONGO_URI` and skip the service commands. If an existing server environment has an empty JWT secret, set a private random value before startup.

Open [DataClean](http://localhost:5173) or [status](http://localhost:5173/status). [API health](http://localhost:5000/api/health) should show `database` as `connected`. Stop both processes with Ctrl+C.

On macOS or Linux, use `npm` in place of `npm.cmd`. For a first-time setup, copy each `.env.example` to `.env` in its own folder, generate a secret with `node -p "require('node:crypto').randomBytes(48).toString('hex')"` and set `JWT_SECRET` in `server/.env`. Start your MongoDB instance before running `npm run dev`.

### Environment

Use [server/.env.example](server/.env.example) and [client/.env.example](client/.env.example). Client variables are public build inputs. Keep secrets on the server.

| Variable | Default or requirement |
| --- | --- |
| PORT, NODE_ENV | 5000, development. Production cookies require HTTPS. |
| MONGO_URI | mongodb://127.0.0.1:27017/dataclean in the example |
| JWT_SECRET, JWT_EXPIRES_IN | Random secret of at least 32 characters, lifetime 7d |
| CLIENT_URL | http://localhost:5173, exact browser origin for CORS and writes |
| MAX_FILE_SIZE_MB, MAX_CSV_ROWS, MAX_CSV_COLUMNS | 10, 100000, 200 |
| UPLOAD_DIR | Defaults to .dataclean/uploads under the user's home directory. Keep outside public paths. |
| VITE_API_URL, VITE_PORT | The API defaults to http://localhost:5000/api in development and /api in production; VITE_PORT defaults to 5173. Update CLIENT_URL if the web port changes. |

## Deploy with Vercel, Railway and Atlas

The React site runs on Vercel. The Express API runs on Railway with an attached persistent volume for private CSV files. MongoDB Atlas stores users, dataset metadata, findings and reports. Vercel forwards `/api/*` to Railway, keeping session cookies on the site's domain.

1. Create an Atlas database user and an Atlas connection URI for this deployment. Allow Railway's outbound connections in Atlas Network Access. Use a dedicated database name. Never commit the URI.
2. Create a Railway service from this repository root using the `Dockerfile`. Attach a persistent volume at `/data` and set `UPLOAD_DIR=/data/uploads`. Railway mounts volumes as root, so set `RAILWAY_RUN_UID=0` for this image. Set `MONGO_URI`, a fresh random `JWT_SECRET` of at least 32 characters, `JWT_EXPIRES_IN=7d`, `NODE_ENV=production` and `CLIENT_URL` to the final Vercel HTTPS origin. Railway supplies `PORT`. Generate a Railway public domain and check `/api/health` for `database: connected`.
3. Create a Vercel project with **Root Directory** at the repository root so the client can import the shared CSV parser. Set the Railway HTTPS origin in the public [Vercel routing configuration](vercel.json). It builds `client/dist`, routes `/api/*` to Railway and supports React page refreshes. Leave `VITE_API_URL` unset so the production client uses `/api`.
4. Visit the Vercel URL, register, upload a small CSV, analyze, clean, download CSV and PDF, then refresh a nested page. Confirm the Railway volume retains uploads after a service restart. If the Vercel domain changes, update Railway `CLIENT_URL` and redeploy the API.

Deployments use private provider settings for the Atlas URI and JWT secret. The local `.env` sample contains a loopback MongoDB URI and cannot connect a hosted API to Atlas. A Vercel preview domain different from `CLIENT_URL` will fail write-origin checks; use the configured production domain for the submission link.

### Format and limits

Upload one UTF-8 CSV with comma, semicolon or tab separators, a unique nonblank header per column and at least one record. Quoted newlines and escaped quotes are supported. A logical record is limited to 65,536 UTF-16 code units. Review inferred types before cleaning. The first 1,000 rows inform type inference. Analysis reads the entire file.

### Safe export

Both original and cleaned CSV downloads stream the selected UTF-8 version, preserving its BOM if present, delimiter, column order, existing quotes and line endings. For spreadsheet safety, headers and cells starting with `=`, `+`, `-`, `@` or their fullwidth equivalents, including after whitespace, control or format characters, receive an apostrophe inside quotes. Leading tabs, CR and LF also trigger protection. This includes negative numbers, which may import as text. Retain the protection when re-saving. Stored files stay unchanged. JSON and PDF findings may contain sensitive values.

## Analysis and quality scoring

A profiling pass computes missing counts, frequencies and numeric statistics. A second pass checks exact row repeats, format and type errors, casing, spacing, constant columns and 1.5 × IQR outliers. Empty strings, null and N/A markers count as missing. New fills use values valid for the target column. Earlier draft operations retain their original behavior on replay. See [analysis rules](docs/analysis-engine.md).

| Metric | Weight | Fraction |
| --- | ---: | --- |
| Completeness | 30% | 1 − missing cells / all cells |
| Uniqueness | 25% | 1 − exact repeats after the first / rows |
| Validity | 25% | 1 − invalid cells / validated populated cells |
| Consistency | 20% | 1 − inconsistent cells / eligible populated cells |

Score = 100 × sum(weight × fraction) / sum(available weights). Count each cell once per metric. Exclude zero denominators, outliers and constant-column warnings. Clamp to 0–100, round to two decimals and return null when nothing applies. Column scores omit row uniqueness. Excellent starts at 90, Good at 75, Fair at 50 and Poor falls below 50. [Worked example](docs/quality-scoring.md).

## Backend API

Paths below follow `/api`. Send the session cookie and set `X-Requested-With: XMLHttpRequest` on writes, including login and registration. Use JSON except for uploads. Sessions use HttpOnly cookies and logout revokes existing sessions across devices. Private resources require ownership. JSON responses include `success` and a payload or error message. Downloads return file content.

| Method | Path | Input or result |
| --- | --- | --- |
| GET | /health | API availability and database state |
| POST | /auth/register, /auth/login, /auth/logout | Register with name, email and password. Login takes email and password. |
| GET | /auth/session, /auth/me | Optional session or required profile |
| PUT | /auth/profile, /auth/change-password | Name and/or email, or currentPassword and newPassword |
| GET | /dashboard/summary, /dashboard/quality-trend, /dashboard/issues, /dashboard/recent-datasets | range of 7d, 30d, 90d or all. Recent supports page, search, sort and order. |

### Analysis API

The following paths are relative to `/api/datasets`. Use one-based pages. Preview, issue and column lists accept limits of 10, 25 or 50.

| Method | Path | Input or result |
| --- | --- | --- |
| GET, POST | /limits, /upload respectively | Limits or one multipart field named file |
| GET | /, /:id, /:id/preview | List by status, search, sort, order and page, fetch details or search rows |
| DELETE | /:id | Delete one version, its file, runs, findings and linked PDFs |
| POST | /:id/analyze | Create a new analysis run |
| GET | /:id/analysis, /:id/columns, /:id/issues | Current results, profiles or findings. Issues support severity, issueType, column and search. |
| GET | /:id/cleaning/preview | Current revision, editable rows, scores and history |
| POST | /:id/cleaning/apply | Send revision and operation, e.g. `{"revision":0,"operation":{"type":"deduplicate"}}` |
| POST | /:id/cleaning/undo, /redo, /reset, /save under the same cleaning prefix | Send the current revision. Saving creates an analyzed copy. |
| GET | /history, /reports | Search, kind, sort by date/name/score, order and page |
| GET, DELETE | /:id/history, /:id/history/:run respectively | Inspect versions and runs or remove an inactive run |
| POST | /:id/restore | Restore as a separate analyzed copy |
| GET | /:id/compare | after identifies another version in the same family. Optional page selects record differences. |
| GET | /:id/export.csv, /:id/analysis.json | Safe CSV or analysis JSON with optional run ID |
| POST | /reports | datasetId, optional beforeId for comparison and optional runId |
| GET, DELETE | /reports/:id | Download, view inline with view=1, or delete a PDF |

[Cleaning operation schemas](server/src/services/cleaning/operations.js) define one-based targets and allowed methods. Invalid requests return 400, unavailable sessions 401, rejected writes 403, unknown or inaccessible resources 404, stale revisions 409, oversized uploads 413 and throttled requests 429.

## Verification

```powershell
npm.cmd test
npm.cmd run lint
npm.cmd run build
npx.cmd playwright install chromium
npm.cmd run test:browser
npm.cmd audit --omit=dev
```

The review passed 119 tests across 10 Jest suites, 88 Chromium layout checks, the browser workflow, the production build and lint. See [test results and manual verification](docs/testing.md).

## AI development experience with CodeZero

Three Code0 reviews in VS Code identified gaps in CSV filename validation, stored cleaning draft replay and PDF comparison content. Codex used those findings to add regression tests. The [Code0 submission file](CODE0_SUBMISSION.md) records the findings, implemented tests, outcomes and the checks the applicant can repeat independently.

It also includes [three Code0 transcript evidence images](CODE0_SUBMISSION.md#code0-evidence-images). The images are rendered from saved session logs and are labeled accordingly.

## Known limitations and future work

- Analysis, cleaning and comparison run in the API process. Large files and long draft histories increase CPU and memory use. Background jobs and incremental processing would improve scalability.
- MongoDB and private files require coordinated backups. A crash can leave a lock or incomplete cleanup. Add recovery tooling before scaling to multiple servers, along with shared rate limiting and file storage.
- Older versions without shared row identifiers support aggregate comparisons only. Built-in PDF fonts display unsupported characters as Unicode code point labels. Embedded multilingual fonts would improve these reports.
- Verification covered local Chromium and temporary MongoDB databases. Cross-browser, production load and assistive-technology testing remain future work.
