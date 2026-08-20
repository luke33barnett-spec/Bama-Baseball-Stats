# Bama Baseball Stats

Hitter and pitcher profile app. Fall Stats and a pitching game log (manual
entry, both with auto-calculated rate stats), Trackman v3 CSV upload (one
pitch-by-pitch export drives pitch rates, exit data, bat tracking, pitch
metrics, and interactive heat maps for both hitters and pitchers), and
one-time player profiles (Motor Preferences, Maven). Two-way players get one
merged page/login since a player is a single record regardless of role. See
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

- `players`
- `fall_stat_entries` — manual entry per scrimmage; AVG/OBP/SLG/OPS/K%/BB% are
  auto-calculated from the counting stats, with a `ratesOverridden` flag +
  fields for the rare case a coach needs to type them in directly.
- `import_batches` + `hitter_pitch_rates` / `hitter_exit_data` /
  `hitter_bat_tracking` / `pitch_events` — hitting side, all derived from one
  Trackman CSV upload per session, traced back to its `import_batches` record.
- `pitching_game_entries` — manual entry per outing (mirrors `fall_stat_entries`);
  ERA/WHIP auto-calculated from IP/ER/BB/H, with an override flag.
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

## Heat maps

Both the hitting and pitching profile sections render an interactive heat map
(`src/components/HeatMap.tsx`, a client component) — hover or click a pitch
for its date, pitch type, call/result, and detail (velocity/spin/exit velo as
available), with a pitch-type filter when a player has more than one type on
record.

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
Postgres instance and run `npx prisma migrate deploy` as part of the build.
