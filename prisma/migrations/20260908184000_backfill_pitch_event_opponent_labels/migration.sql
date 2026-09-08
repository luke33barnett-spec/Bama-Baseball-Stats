-- Backfill opponent_label on pitch_events / pitcher_pitch_events for rows
-- that predate that column (added in 20260908180658_pitch_event_opponent_label).
-- Sourced from the sibling rollup rows for the same player + session date
-- (hitter_pitch_rates / pitcher_pitch_type_sessions), which have carried
-- opponent_label since 20260904181055_opponent_labels and are computed from
-- the same import, so they reliably agree.

UPDATE "pitch_events" AS pe
SET "opponent_label" = hpr."opponent_label"
FROM "hitter_pitch_rates" AS hpr
WHERE pe."opponent_label" IS NULL
  AND hpr."player_id" = pe."player_id"
  AND hpr."session_date" = pe."session_date"
  AND hpr."opponent_label" IS NOT NULL;

UPDATE "pitcher_pitch_events" AS ppe
SET "opponent_label" = ppts."opponent_label"
FROM "pitcher_pitch_type_sessions" AS ppts
WHERE ppe."opponent_label" IS NULL
  AND ppts."player_id" = ppe."player_id"
  AND ppts."session_date" = ppe."session_date"
  AND ppts."opponent_label" IS NOT NULL;
