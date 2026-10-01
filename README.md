# Bama Baseball Stats

Hitter and pitcher profile app. Fall Stats and a pitching game log (manual
entry, both with auto-calculated rate stats), Trackman v3 CSV upload (one
pitch-by-pitch export drives pitch rates, exit data, bat tracking, pitch
metrics, and interactive heat maps for both hitters and pitchers) or a
Trackman "Post Game Pitcher" PDF report, and one-time player profiles (Motor
Preferences, Maven). A player's profile shows only the section(s) matching
their actual role — hitting-only, pitching-only, or both for a genuine
two-way player — rather than every player getting both. See
`docs/hitter-schema-design.md` for the original schema design doc this was
built from.

Next.js (App Router, TypeScript) + PostgreSQL + Prisma.

## Getting started

1. Copy `.env.example` to `.env` and fill in `DATABASE_URL`, `ADMIN_PASSWORD`,
   and `SESSION_SECRET`.
2. Install dependencies and set up the database:

   ```bash
   npm install
   npx prisma migrate dev
   npx prisma db seed   # optional: adds a sample roster
   ```

3. Run the dev server:

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000). Sign in as admin with
   `ADMIN_PASSWORD`, or as a player with their login identifier (lowercase
   last name, or `lastname` + jersey number if there's a collision) and
   password `{lastname}123`.

## Auth

- Admin: one shared password (`ADMIN_PASSWORD` in `.env`) for all coaches/staff.
- Player: `players.login_identifier` + `{lastname}123`, hashed with bcrypt.
  Session is a signed cookie (HMAC, `SESSION_SECRET`), not JWT/OAuth — matches
  the simple auth scheme in the design doc.

## Data model

`prisma/schema.prisma` implements:

- `players` — includes `trackman_id` (batting) and `trackman_pitcher_id`
  (pitching), matched/backfilled independently since Trackman doesn't
  guarantee a two-way player gets the same numeric ID for both roles.
  Which profile sections a player sees is decided at render time by
  `src/lib/playerRole.ts` (position tag, trackman IDs, and actual data
  presence — not a fixed list), not stored as a role field.
- `fall_stat_entries` — manual entry per scrimmage; AVG/OBP/SLG/OPS/K%/BB% are
  auto-calculated from the counting stats, with a `ratesOverridden` flag +
  fields for the rare case a coach needs to type them in directly.
- `import_batches` + `hitter_pitch_rates` / `hitter_exit_data` /
  `hitter_bat_tracking` / `pitch_events` — hitting side, all derived from one
  Trackman CSV upload per session, traced back to its `import_batches` record.
- `pitching_game_entries` — manual entry per outing (mirrors `fall_stat_entries`):
  full box score (H/2B/3B/HR allowed, R, ER, BB, K, HBP, SB/CS, sacrifices) plus
  raw pitch counts (balls, strikes, swings, whiffs, pitches in/out of zone,
  swings out of zone). ERA/WHIP/BAA/K-BB%/Zone%/Chase%/Whiff% are all
  auto-calculated from those, with an override flag.
- `pitcher_pitch_type_sessions` / `pitcher_pitch_events` — pitching side of the
  same Trackman CSV: one row per pitch type per outing (usage%, velocity, spin,
  break, extension, VAA, zone%, whiff%) and raw per-pitch data for the heat map.
- `motor_preferences_profile` / `maven_profile` — one-time profiles, stored as
  flexible JSON (`{ notes: string }` for now) until the real field list for
  each is confirmed.

## CSV import

A real Trackman v3 export is one pitch-by-pitch CSV covering both teams, both
sides of the ball — `src/lib/trackman.ts` filters to our team (`OUR_TEAM_CODE`,
currently `"ALA_CRI"`) and `src/lib/importTrackman.ts` does the rest, for
hitting and pitching in the same pass:

1. Each row becomes a `pitch_events` (hitting) or `pitcher_pitch_events`
   (pitching) row — location, pitch type/call, exit velocity, and the
   relevant swing/whiff/chase/zone/barrel or velocity/spin/break flags.
2. Rows are grouped by batter/pitcher + date, aggregated into one
   `hitter_pitch_rates` / `hitter_exit_data` / `hitter_bat_tracking` row (hitting)
   or one `pitcher_pitch_type_sessions` row per pitch type (pitching) per session.
3. Players are matched by `players.trackman_id` (batting) or
   `players.trackman_pitcher_id` (pitching) — Trackman's numeric `BatterId` /
   `PitcherId`. A first-time name match backfills the relevant field (so a
   two-way player's batting and pitching rows land on the same player record
   even though Trackman may assign them different IDs), and a name with no
   match at all gets a new player record created automatically (jersey
   number, class year, and position are then editable on the admin page).

The zone definition (for chase/zone rates) and the barrel definition (a
fixed high-EV/line-drive-to-flyball window, not Statcast's real sliding
matrix) are both documented as approximations in `src/lib/trackman.ts` —
adjust there if real numbers should be more precise.

Player name matching (CSV and PDF alike) lives in `src/lib/playerMatching.ts`:
tries an exact first+last match, then falls back to last-name-only when it's
unique on the roster (so a spelling difference like "Johnny" vs "John" can't
create a duplicate), and only creates a new player when neither matches.

## PDF import

A Trackman "Post Game Pitcher" PDF report — a per-outing summary, not a raw
pitch log — can be uploaded through the same "Import Trackman Data" form
(`src/lib/importPitcherReportPdf.ts`). It fills in one `pitching_game_entries`
row (the game stat line) and one `pitcher_pitch_type_sessions` row per pitch
type (the report's "Current" metrics — Season/Difference are ignored since
the app computes its own season-to-date). It has no pitch-location data, so
it can't feed the heat map the way a CSV export can. The report doesn't
distinguish earned from unearned runs, so earned runs are set equal to total
runs allowed — a documented assumption, worth checking if a game had an
error-driven run.

This deliberately uses only `pdf-parse`'s `getText()` (the plain text
layer), never `getTable()`. `getTable()` goes through `pdfjs-dist`'s
rendering/geometry internals, which need a browser `DOMMatrix` that Node
doesn't provide — that crashed in production (`DOMMatrix is not defined`)
even though it worked in every environment tested locally, which made it
unreliable enough to avoid rather than keep chasing. `getText()`'s raw
output isn't naturally table-shaped (column-header words end up interleaved
with the data, and *how* they interleave differs between reports), so the
parser classifies each line — known header vocabulary or a
Current/Season/Difference label gets discarded, a number is collected as
data, and anything else before the first number is a pitch-type name —
which is fine, since the actual numeric block itself is always clean and
contiguous. Full reasoning is in the file's top comment.

`pdf-parse` needs `serverExternalPackages: ["pdf-parse", "pdfjs-dist"]` in
`next.config.ts` (already set) so Next doesn't bundle its worker script in a
way that breaks its own runtime file resolution. The route also loads
`importPitcherReportPdf` (and therefore `pdf-parse`) via a *dynamic* import
inside the PDF branch of `/api/upload`, not a static top-level import — if
that library ever fails to load in some environment, only a PDF upload
fails (with a real error), instead of crashing the whole route (which would
otherwise take plain CSV uploads down with it, since they'd load the same
broken module just by hitting the same file).

## Hitter Stats Google Sheet Sync

Hitter stats (`FallStatEntry`) no longer have a manual-entry UI — they're
synced from the team's hitter stats Google Sheet instead. Pitchers are
unaffected: pitcher bulk/single-game entry (`/admin/players/bulk-entry/pitching`
and the single-outing form on a pitcher's profile) still work exactly as
before. A hitter's Fall Stats entries can still be **edited** from their
profile page (`FallStatEntryRow`'s Edit button) as a correction safety
valve — but the next sheet sync replaces that player's entries wholesale, so
an edit doesn't "stick" past the next sync. The sheet is the source of
truth, not the app.

**Two sheets feed the sync**, both exported/read as CSV:
- **Totals** — one row per hitter ("First Last"), season-to-date counting
  stats (PA, AB, H, 2B/3B/HR, BB, SO, etc., plus EX/EX OPP). Its own rate
  columns (AVG, EX%, BB/K, ...) are ignored — the app recomputes every rate
  from the raw counts itself (`computeRates`/`computeExPct` in
  `src/lib/fallStats.ts`), the same "never trust a derived number, only the
  counts" principle the rest of the app follows.
- **QAB** — one row per hitter, named by **last name only** (`"Taylor, E."`
  when two hitters share a last name), with the raw plate-discipline counts:
  `Takes OOZ`/`Total OOZ` (chase rate), `Heart Swings`/`Heart Total` (moved-on
  rate), `Poor Decisions`/`Total Pitches` (overall zone rate), and `QAB`.
  Optional — a hitter with no QAB row just gets `null` plate-discipline
  fields, same as a manually-entered row that skipped them.

Both parsers (`src/lib/sheetSync.ts`) find their header row by looking for a
"Player" column (so title rows above it, like "ALABAMA BASEBALL — FALL
STATS", are fine) and stop at a blank row or a "Totals" row.

**Sync replaces, not appends:** for every hitter on the Totals sheet,
`syncHittersFromSheets` deletes that player's existing `FallStatEntry` rows
and creates exactly one new one holding the sheet's current season-to-date
line. This is deliberate — `HittingSection`'s "Season to date" row sums
*every* `FallStatEntry` a player has, so leaving old per-scrimmage rows next
to a new season-cumulative row would double-count. Player matching reuses
`resolvePlayerByDisplayName` (Totals sheet, "First Last", auto-creates an
unmatched name) and a last-name(+first-initial) matcher for the QAB sheet
(never auto-creates — a last-name-only row has nothing to create a player
from; an unmatched QAB row is reported back, not guessed).

**Three ways a sync happens:**
1. **Live, via the Google Apps Script webhook** — `/api/webhooks/sheet-sync`
   (bearer-secret auth, `SHEET_SYNC_SECRET`). See
   `docs/google-apps-script-sheet-sync.gs` — paste it into the sheet's
   Extensions > Apps Script editor, set `SYNC_SECRET` to match the
   `SHEET_SYNC_SECRET` env var on Vercel, and add an **installable** "On
   edit" trigger (Apps Script editor's left sidebar → Triggers (clock icon)
   → **+ Add Trigger** → function `onEditInstallable`, event source "From
   spreadsheet", event type "On edit"). This has to be an installable
   trigger, not the auto-detected simple `onEdit(e)` — a simple trigger runs
   sandboxed and can't make the outbound `UrlFetchApp` call this needs. The
   first save of the trigger prompts a one-time Google OAuth authorization
   (the script is calling an external URL) — that's expected.
2. **Manual, via the admin UI** — `/admin/players/bulk-entry` ("Hitter Sheet
   Sync" tab) takes a Totals CSV (required) and QAB CSV (optional) as file
   uploads and runs the same sync. Used for the initial backfill, and as a
   fallback if the live trigger isn't firing for some reason.
3. **Directly**, by calling `syncHittersFromSheets(totalsCsv, qabCsv)` from
   `src/lib/sheetSync.ts` — both other paths are thin wrappers around it.

**Setup — env var:** `SHEET_SYNC_SECRET` — any random string, set on Vercel
and mirrored into the Apps Script's `SYNC_SECRET` constant. Same
bearer-token pattern as `CRON_SECRET` for the Trackman sync. Leave it unset
locally/on Vercel and the webhook route just 401s every request — the admin
upload path (`/api/admin/sheet-sync`) doesn't need it, since it's already
behind the admin login.

## Heat maps

Both the hitting and pitching profile sections render an interactive heat map
(`src/components/HeatMap.tsx`, a client component) — hover or click a pitch
for its date, pitch type, call/result, and detail (velocity/spin/exit velo as
available). Filterable by pitch type when a player has more than one type on
record, and by the opponent's handedness (vs LHP/RHP on a hitter's heat map,
using `pitch_events.pitcher_throws`; vs LHH/RHH on a pitcher's, using
`pitcher_pitch_events.batter_side`) when that data is present.

## Deleting a player

Admin → player page → Danger Zone. Permanently deletes the player and
everything tied to them via cascade. Mainly for cleaning up duplicates from
name inconsistencies across imports (e.g. a CSV's "Johnny Lemm" that should
have matched the roster's "John Lemm") — prefer fixing the match (or setting
`trackman_id/trackman_pitcher_id` directly on the correct player) over
deleting when possible, since deletion takes all of that player's stats with
it.

## Deploy

Any Next.js host works (e.g. Vercel) — point `DATABASE_URL` at a hosted
Postgres instance and run `npx prisma migrate deploy` as part of the build
(already wired into `npm run build`).

**On Neon (or anything else that pools connections):** also set `DIRECT_URL`
to the *unpooled* connection string (no `-pooler` in the hostname — Neon's
own dashboard shows both). `migrate deploy` takes a Postgres advisory lock
that doesn't work reliably over a pooled connection and will fail with
`P1002` (timed out acquiring the lock) if `DIRECT_URL` isn't set. The app's
own runtime queries still go through `DATABASE_URL` (pooled, better for
serverless) — only the CLI (`prisma.config.ts`) uses `DIRECT_URL`.

## Trackman FTP Auto-Sync (currently paused)

**Status as of 2026-09-15: the schedule is off** pending a retest. Every
attempt (scheduled and manual) failed the same way — Vercel's function ran
until its own 300s timeout killed it (`FUNCTION_INVOCATION_TIMEOUT`), well
past the FTP client's own 30s timeout, meaning the hang was below the level
our own code could catch. At the time this was attributed to Vercel's
serverless egress IPs not being allowlisted for the FTP server's
passive-mode data connection.

**2026-09-26 update: `FTP_HOST` had the wrong value the whole time.**
`FTP_HOST` (both `.env.example`'s default and, per prior commits, what was
set on Vercel) was `trackmanbaseball.com` — but the team's actual FTPS host
is `ftp.trackmanbaseball.com`, a different hostname that resolves to a
completely different IP. Every past test was very possibly connecting to
the wrong server the whole time, not hitting a real IP-allowlist wall on
the correct one. `.env.example` and the code comments are fixed; **the
Vercel project's `FTP_HOST` env var still needs updating to
`ftp.trackmanbaseball.com` before retesting** — this repo has no way to
change that itself. Once it's updated, re-run
`.github/workflows/trackman-sync.yml` manually (Actions tab → **Run
workflow**) to see if that alone resolves it, before assuming an IP
allowlist or a trusted-network machine is still needed.

The framework is left in place, just not running automatically:
- `vercel.json`'s `crons` array is empty (no scheduled trigger).
- `.github/workflows/trackman-sync.yml` has no `schedule:` trigger, only
  `workflow_dispatch` — trigger it manually from this repo's **Actions**
  tab → **Trackman FTP Sync** → **Run workflow** whenever you want to
  test again.

Manual CSV upload (the admin "Upload CSV" flow) is completely separate
code and is unaffected by any of this — it doesn't touch the FTP
connection at all.

`src/lib/ftpImport.ts` + `src/app/api/cron/trackman-sync/route.ts` +
`vercel.json` connect to the team's Trackman FTPS drop and auto-import
new CSVs, when running — no manual upload needed for practice/intrasquad
data.

**How it decides what to import:** it recursively scans `FTP_REMOTE_DIR`
(default `/v3`) for `.csv` files. For each one it hasn't imported before
(matched by filename against `import_batches.source_filename`), it
downloads the file and checks every row's opposing team code (the same
`deriveOpponentLabel` logic the rest of the app uses) — only if *every*
row in the file is intrasquad (both sides are our own team code) does it
get imported. A file with even one real-opponent row is left alone, on
the assumption that's a game file meant for the normal admin CSV upload
flow (or a future, more deliberate game-import path) rather than
something to auto-ingest unreviewed.

**Setup — env vars (Vercel dashboard, not committed):**
- `FTP_HOST`, `FTP_USER`, `FTP_PASSWORD` — the FTPS credentials (explicit
  FTP over TLS, matching what's configured in the team's FileZilla site).
- `FTP_PORT` — optional, defaults to 21.
- `FTP_REMOTE_DIR` — optional, defaults to `/v3`.
- `CRON_SECRET` — any random string. Both schedulers below sign their
  requests to `/api/cron/trackman-sync` with this as a bearer token, so
  the route can tell a real trigger apart from a public hit on the URL.
  Leave it unset locally; the route just skips the check.

**Re-enabling later:** once the network issue is sorted (or the sync is
moved to run from a trusted-network machine instead of Vercel), the plan
was two schedulers, because Vercel's Hobby plan caps cron jobs at once a
day:
- **`.github/workflows/trackman-sync.yml`** as the real cadence — add
  back a `schedule:` trigger (e.g. `- cron: "0 */2 * * *"` for every 2
  hours) to run via GitHub's own scheduler, not subject to Vercel's
  Hobby limit since it just calls the same endpoint from the outside.
  Needs a `CRON_SECRET` repository secret added under this repo's
  **Settings → Secrets and variables → Actions**, matching the value set
  on Vercel (already done).
- **`vercel.json`** as a once-a-day backstop — add back a cron entry
  (e.g. `{"path": "/api/cron/trackman-sync", "schedule": "0 10 * * *"}`)
  in case the GitHub Actions schedule ever doesn't fire (GitHub
  auto-disables scheduled workflows after 60 days with no commits to the
  repo). If you move to Vercel Pro, this can become the primary schedule
  instead (any interval works) and the GitHub workflow can be dropped.

**Duplicate/re-run safety:** a file is only ever imported once — by
filename. If Trackman re-uses a filename for a different game, it won't
be re-imported; rename it manually (or delete the old import batch first)
if that ever happens. Firing both schedulers close together is harmless
for the same reason.
