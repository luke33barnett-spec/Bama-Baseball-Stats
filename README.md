# Bama Baseball Stats

Hitter profile app: Fall Stats (manual entry), Trackman v3 CSV upload (pitch
rates, exit data, bat tracking, and a pitch-location heat map all derived from
one pitch-by-pitch export), and one-time player profiles (Motor Preferences,
Maven). See `docs/hitter-schema-design.md` for the original schema design doc
this was built from.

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

- `players`
- `fall_stat_entries` — manual entry per scrimmage; AVG/OBP/SLG/OPS/K%/BB% are
  auto-calculated from the counting stats, with a `ratesOverridden` flag +
  fields for the rare case a coach needs to type them in directly.
- `import_batches` + `hitter_pitch_rates` / `hitter_exit_data` /
  `hitter_bat_tracking` / `pitch_events` — all derived from one Trackman CSV
  upload per session (see below), traced back to its `import_batches` record.
- `motor_preferences_profile` / `maven_profile` — one-time profiles, stored as
  flexible JSON (`{ notes: string }` for now) until the real field list for
  each is confirmed.

## CSV import

A real Trackman v3 export is one pitch-by-pitch CSV covering both teams —
`src/lib/trackman.ts` filters to our team (`OUR_TEAM_CODE`, currently
`"ALA_CRI"`) and `src/lib/importTrackman.ts` does the rest:

1. Each row becomes a `pitch_events` row (location, pitch type/call, exit
   velocity, swing/whiff/chase/zone/barrel flags).
2. Rows are grouped by batter + date, and that group is aggregated into one
   `hitter_pitch_rates` / `hitter_exit_data` / `hitter_bat_tracking` row per
   session (whichever of those three the session actually has data for).
3. Batters are matched to players by `players.trackman_id` (Trackman's
   numeric `BatterId`); a first-time name match backfills that field, and a
   name with no match at all gets a new player record created automatically
   (jersey number, class year, and position are then editable on the
   player's admin page).

The zone definition (for chase/zone rates) and the barrel definition (a
fixed high-EV/line-drive-to-flyball window, not Statcast's real sliding
matrix) are both documented as approximations in `src/lib/trackman.ts` —
adjust there if real numbers should be more precise.

## Deploy

Any Next.js host works (e.g. Vercel) — point `DATABASE_URL` at a hosted
Postgres instance and run `npx prisma migrate deploy` as part of the build.
