# Architecture

## Dataset analysis

The [analysis API](../README.md#analysis-api) uses the dataset owner's session and the private CSV file. It never accepts a file path or an owner ID from the client. The POST stays open until processing finishes. A viewer opening a processing dataset checks its status every 2.5 seconds. The client keeps the previous report mounted during these checks.

### How findings are calculated

See the [analysis engine](analysis-engine.md) for parsing, inference, profiling, rule definitions and scoring.

### Publication and recovery

The upload service allocates the dataset ID before inserting metadata. If the insert fails, it checks that ID and owner before discarding the CSV. A confirmed insert can still complete the upload. On cancellation, the service removes metadata before removing the file. If MongoDB cannot confirm the outcome, the service retains the bytes for recovery.

1. A conditional update on the owned `Dataset` sets a unique `processingId` and changes its status to `processing`. Analysis and deletion share this lock. A competing write returns HTTP 409.
2. A new `Analysis` holds the profiles and summary. The engine writes `Issue` records in batches, flushing after a row when it reaches 500 findings or 500,000 value characters. Reads follow the dataset's published `analysisId`, so partial batches remain private to the run.
3. On completion, a single dataset update publishes the new ID, counts, timestamp and [quality scores](quality-scoring.md) and releases the lock. Completed runs and their issues remain available in History. A failed run restores the previous status and discards its own records only if it still holds the lock. This protects published records if a database acknowledgement is lost.
4. Deleting an archived run removes its issues and leaves saved PDF snapshots intact. Deleting a dataset removes its file, metadata, runs, findings and any reports referencing it. A missing CSV does not block deletion. If a metadata delete fails, the service checks whether the record still exists before restoring the file or continuing cleanup. Other saved versions retain their own files and lineage.

The engine keeps distinct-value maps, numeric observations and duplicate keys in memory. Storage for findings grows with the number of issues. There is no background job queue or automatic recovery after a process crash. A crash can leave an outstanding lock, unpublished records or a pending file deletion. Check for an active writer and identify the published run before reconciling storage. Originals and MongoDB should be backed up together.

## Dashboard API and metrics

All four GET routes require the session cookie. Express sets the owner from the authenticated user. Zod rejects unknown parameters including `userId`. Queries start with this owner, and the compound indexes cover the upload date and analysis date within each account. Results use the existing `success` flag and a `data` field.

| Route | Response |
| --- | --- |
| `/api/dashboard/summary` | Upload and record counts, average quality, issue total, analyzed and issue summary counts, quality bands and the previous period when applicable |
| `/api/dashboard/quality-trend` | Daily mean score and dataset count ordered by UTC analysis date. Dates without observations are omitted. |
| `/api/dashboard/issues` | Counts for the four error categories and any nonzero warning categories, their sum and the number of completed analyses with a summary |
| `/api/dashboard/recent-datasets` | File metadata, page, page size, matching count and total pages |

All endpoints accept `range=7d`, `30d`, `90d` or `all`. The UI starts at 30 days. Omitting the API parameter selects all time. A bounded range includes today up to now and the preceding N−1 UTC calendar days. The previous period covers the immediately preceding N complete days. Cards only compare periods with observations on both sides. All time has no comparison.

Recent datasets also accepts `search` (literal case-insensitive filename fragment), `page` (one-based), `order` (`asc` or `desc`) and `sort` (`originalName`, `fileSize`, `rowCount`, `columnCount`, `qualityScore`, `status` or `createdAt`). Pages contain up to five records, newest first by default. The record ID breaks sort ties.

### Calculation rules

- **Total Datasets** counts uploads by `createdAt` regardless of status. **Total Records** sums their stored row counts. The recent table uses the same upload window.
- **Completed analysis** uses `analyzedAt` in the selected period and a status of `analyzed` or `cleaned`. A processing dataset with a published `analysisId` retains its earlier contribution until replacement. Each dataset contributes at most once, independently of its upload date.
- **Average Quality Score** gives equal weight to each numeric score, including zero. An empty set returns null, shown as N/A. The trend applies this mean per analysis day.
- **Quality bands** use the stored two-decimal score. Excellent starts at 90, good at 75, fair at 50 and poor is below 50. Each percentage divides the band count by the number of scored datasets in the window.
- **Issues** sum the stored counts from the latest published summary per dataset. An unscored analysis contributes its findings in full.
- The issue legend divides each count by the total findings. A missing summary contributes no reported findings. The chart distinguishes absent summaries from explicit zero counts. Empty denominators render zero shares.

## Workspace

`ProtectedRoute` waits for session restoration before rendering `AppLayout`. The layout owns the drawer, sidebar width and logout confirmation. Nested routes render through React Router's `Outlet`. The sidebar, breadcrumbs, profile menu and route titles use `client/src/routes/navigation.js`.

The document applies the saved theme or system color preference before React loads. `ThemeProvider` updates the shared Tailwind tokens. The browser stores `dataclean.theme` and `dataclean.compact` as display preferences. Sessions continue to use the HttpOnly cookie.

## Authentication and sessions

1. `AuthProvider` calls `GET /api/auth/session` on startup. Without a cookie the server returns an anonymous session. With a cookie the server applies the same verification as `GET /api/auth/me`. In browsers with `BroadcastChannel`, signing in, registering or signing out prompts other tabs on the same origin to clear the current view and check the session again. The notification carries no user data or credentials.
2. React Router waits for restoration. Signed-in visitors go to `/dashboard`, and guests who open a private page go to `/login`. The API verifies protected requests independently.
3. Express accepts credentialed requests from the configured frontend origin. A custom header on writes forces cross-origin browser clients to preflight the request. The server rejects mismatched origins and missing headers. See the [OWASP CSRF guidance](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html#employing-custom-request-headers-for-ajaxapi).
4. Zod validates strict input schemas. The User model normalizes email addresses and creates a unique index. Registration stores a bcrypt hash with cost 12. A public field list controls serialization, and normal queries exclude the hash.
5. The API signs the account ID, session version, issuer and expiry in a JWT. The HttpOnly cookie is scoped to `/api`, uses SameSite=Lax, and adds Secure in production. React keeps the public user in memory. See [MDN's cookie attributes](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie).
6. Protected requests verify the token and compare its version with the current user document. Changing a password increments the version, invalidates older cookies and issues a new cookie. Logging out increments the version and clears the cookie. This design signs out other devices too.

The rate limiter keeps counts in the API process. Multiple API replicas would need a shared rate-limit store. Session revocation uses MongoDB and persists across server restarts.

## System status

1. Vite serves the React client. React Router renders `StartupPage` at `/status`.
2. On mount or refresh, `useHealth` requests `/health` through the shared Axios client. The API base URL includes `/api`.
3. Express applies development logging, Helmet, CORS and JSON parsing. The health router sends `GET /api/health` to the controller.
4. The controller reads Mongoose's current connection state and returns an uncached JSON response. It does not read or write dataset records.
5. The client displays the result and the check time. If the request fails, it shows the API as unreachable and the database state as unknown. The user can retry without reloading the page.

## Health contract

| Field | Meaning |
| --- | --- |
| `success` | `true` when the API serves the health request |
| `message` | `DataClean API is running` |
| `timestamp` | Current UTC time in ISO 8601 format |
| `database` | Mongoose connection state at request time |

A successful health check confirms API availability. MongoDB may still be disconnected. An empty `MONGO_URI` skips connection setup. A configured URI starts a connection attempt after the HTTP listener is ready. If that attempt fails, the server logs the error type and continues serving health checks.

## Boundaries

- `server/src/app.js` configures Express and exports the app for Supertest. Unknown routes and parsing failures return JSON.
- `server/src/server.js` opens the listener. On SIGINT or SIGTERM it stops taking requests, lets active requests finish and disconnects Mongoose. A ten-second timeout bounds shutdown.
- `client/src/styles/index.css` defines the shared Tailwind theme. Reusable status components keep labels and color cues together.
- Phase 4 adds the dashboard over `Dataset` alongside `User`. Storage fields for score, analysis time and issue counts default to null.
- Phase 5 extends the same model. Multer streams one upload to private disk. The shared parser decodes UTF-8 incrementally and validates complete logical records. The API saves metadata after validation and uses the original file for paginated search. On a failed insert it removes the upload. During deletion it renames the original first and restores it if MongoDB rejects the delete. The dashboard refetches its owner-scoped queries on mount.
- The inference service stores up to three non-missing examples per column, clipped to 120 characters each. The eight labels are String, Integer, Decimal, Boolean, Date, Email, Mixed and Empty. Confidence is rounded to a whole percentage. Empty reports 100% when the sample has no populated values. See [import limits and storage](../README.md#format-and-limits).

## Future design decisions

Add an entry when a decision has been made.

| Date | Problem | Chosen approach | Trade-offs | Related files or tests |
| --- | --- | --- | --- | --- |
| | | | | |

## Versions, drafts and reports

Each saved version is an independent Dataset with private storage. Cleaning replays a revisioned list of operations on the source file. The cursor selects the applied prefix. Applying after undo replaces the redo branch. A conditional revision check rejects stale writes. Saving locks the source, builds and analyzes a separate file, then publishes the copy. A partial unique index on owner, source and revision prevents saving the same revision twice.

History queries the owner's family and resolves older parent links. Restoring writes a new file and analysis. Stable source row and column numbers survive edits, renames and removals. Comparison counts added and removed IDs and checks shared columns for modified records. It returns 20 differences per page. Versions without shared row origins show only aggregate changes.

CSV exports scan the stored UTF-8 file incrementally. [Safe export](../README.md#safe-export) protects headers and values. JSON appends issues from a sorted MongoDB cursor. PDF generation uses jsPDF and AutoTable on the server. Report documents include the PDF buffer, owner, dataset and run references, name, kind, size, score and timestamps. List queries omit the buffer. A report remains a snapshot if a previous analysis is removed. Dataset deletion also removes linked reports.

Owner-first indexes support upload dates, analysis dates, version families, score migration, report ordering, run pagination and issue retrieval. Search escapes special characters for literal matching. Substring searches and deep offset pagination can still scan many records.
