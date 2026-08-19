# Bama Baseball Stats

Hitter profile app: Fall Stats (manual entry), Trackman-style CSV uploads (Pitch
Rates / Exit Data / Bat Tracking / Heat Map pitch events), and one-time player
profiles (Motor Preferences, Maven). See `docs/hitter-schema-design.md` for the
original schema design doc this was built from.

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
  `hitter_bat_tracking` / `pitch_events` — CSV-sourced data, one row per
  upload traced back to its `import_batches` record. Heat maps are queries
  over `pitch_events`, not a stored table.
- `motor_preferences_profile` / `maven_profile` — one-time profiles, stored as
  flexible JSON (`{ notes: string }` for now) until the real field list for
  each is confirmed.

CSV column names assumed for upload parsing (see `src/lib/importCsv.ts`):
snake_case, matching the field names in the schema doc (e.g. `session_date`,
`exit_velocity_avg`, `plate_x`). Adjust the parser once real Trackman export
samples are available.

## Deploy

Any Next.js host works (e.g. Vercel) — point `DATABASE_URL` at a hosted
Postgres instance and run `npx prisma migrate deploy` as part of the build.
