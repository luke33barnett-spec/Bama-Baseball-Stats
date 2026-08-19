# Hitter Profile — Schema Design (Phase 1: Hitters Only)

Scope: hitters only for now. Fall Stats = manual entry. Pitch Rates / Exit Data / Bat Tracking / Heat Maps = CSV upload (stand-in for future direct Trackman API connection). Motor Preferences Profile and Maven Profile = one-time manual entry per player.

---

## Auth

No per-coach accounts. A single shared password gates the admin side; a per-player password gates each player's own profile.

- **Admin password:** `Yellowhammer` (shared by all coaches/staff)
- **Player password:** `{lastname}123`, lowercase, e.g. `smith123`
  - Login identifier = lowercase last name. If two players share a last name, append jersey number to the identifier (`smith12`) to keep it unique — password stays `{lastname}123` for both, only the identifier disambiguates.
  - Store the password as a hash (bcrypt), not plaintext, even though the scheme itself is simple.

```
players
├── id                 PK
├── first_name
├── last_name
├── jersey_number
├── class_year         (Fr/So/Jr/Sr, etc.)
├── position           (for later pitcher expansion; nullable for now)
├── login_identifier    UNIQUE  -- lastname, or lastname+jersey if collision
├── password_hash
├── active              BOOLEAN default true
└── created_at
```

---

## 1. Fall Stats (manual entry)

One row per scrimmage per player. Coach picks a player, enters a scrimmage + date, then fills in the sheet's numbers.

```
fall_stat_entries
├── id                  PK
├── player_id           FK → players
├── scrimmage_label      (free text, e.g. "Fall World Series G3" or opponent name)
├── game_date
├── entered_by           (free text — coach's name, optional)
├── created_at
├── updated_at
│
│  -- traditional counting stats (from sheet)
├── pa, ab, r, h, doubles, triples, hr, rbi, so, sb, cs, po, hbp, sac
│
│  -- rate/derived stats
├── ex, ex_opp                      -- "Ex" / "Ex Opp" as written on sheet
├── avg, obp, slg, ops, k_pct, bb_pct
│
│  -- plate discipline / zone data
├── pitches_out_of_zone, swings_out_of_zone, chase_rate
├── heart_pitches, heart_swings, moved_on_rate
├── overall_zone_pct, quality_at_bat_pct
```

**Open decision:** do you want AVG/OBP/SLG/OPS/K%/BB% auto-calculated from the counting stats (AB, H, BB, etc.) so a coach can't fat-finger a rate stat that doesn't match the counts, or typed in directly since they're copying straight off a handwritten sheet that already has them computed? I'd lean toward: auto-calculate and show the field as read-only, with a small "override" toggle for edge cases (e.g. sheet total doesn't match a formula because of a scorekeeping quirk). Let me know if you'd rather they just type in everything as-is.

A player's Fall Stats section on their profile = a table/list of all their `fall_stat_entries`, most recent first, plus season-to-date aggregates rolled up across entries.

---

## 2. CSV-sourced sections

These will eventually come straight from the Trackman API. For now: CSV upload → parsed → normalized into these tables. I'd keep an `import_batches` table regardless of source, so every number is traceable back to the file (or API pull) it came from — this matters once you're troubleshooting a weird stat.

```
import_batches
├── id                  PK
├── data_type           ENUM: pitch_rates | exit_data | bat_tracking | pitch_events (heat maps)
├── source_filename
├── uploaded_by          (free text for now, since admin auth is shared)
├── uploaded_at
├── row_count
└── status               ENUM: processed | processed_with_warnings | failed
```

### 2a. Pitch Rates
```
hitter_pitch_rates
├── id                  PK
├── player_id           FK
├── import_batch_id     FK
├── session_date         (game/session the CSV row is from)
├── swing_pct, miss_pct, contact_pct, chase_pct, in_zone_whiff_pct
```

### 2b. Exit Data
```
hitter_exit_data
├── id                  PK
├── player_id           FK
├── import_batch_id     FK
├── session_date
├── exit_velocity_avg, exit_velocity_90th, launch_angle_avg
├── hit_95_pct, barrel_pct, max_exit_velocity, hard_hit_pct
```

### 2c. Bat Tracking
```
hitter_bat_tracking
├── id                  PK
├── player_id           FK
├── import_batch_id     FK
├── session_date
├── bat_speed, bat_attack_angle, bat_impact_angle
```

### 2d. Heat Maps
Heat maps aren't really an aggregate stat — they're rendered from pitch-by-pitch location data (plate x/z coordinates) tagged with outcome info. So this needs a raw, pitch-level table rather than a summary table like the three above:

```
pitch_events
├── id                  PK
├── player_id           FK
├── import_batch_id     FK
├── session_date
├── plate_x, plate_z     -- pitch location, used to bucket into the heat map grid
├── pitch_type            (nullable — you may want to filter heat maps by pitch type later)
├── exit_velocity         (nullable — pitch may not have been put in play)
├── is_swing, is_miss, is_chase, is_barrel, is_in_zone
├── slg_value              -- outcome value for that pitch, if you want an SLG heat map
```

Each heat map (SLG / exit velo / miss / chase / barrel%) is then a query over `pitch_events`, bucketed into zone cells, not a stored table of its own. That also gives you "filter pitches" for free (by pitch type, by count, by date range) later, matching what you'd noted about wanting filterable heat maps.

**Open decision:** does your Trackman CSV export include plate_x/plate_z per pitch already (it should, in the standard v3 export), or will the CSVs for this phase be a different, simplified format? If it's a different format, I'll want to see a sample before finalizing the parser.

---

## 3. One-time profiles

Entered once per player, editable anytime, not tied to a date/session.

```
motor_preferences_profile
├── id                  PK
├── player_id           FK, UNIQUE
├── fields               (TBD — you hadn't specified the actual fields yet)
└── updated_at

maven_profile
├── id                  PK
├── player_id           FK, UNIQUE
├── fields               (TBD — same)
└── updated_at
```

I left these two generic since the sheet just lists them as headers with no fields under them yet — let me know what goes in each and I'll flesh out the columns.

---

## Open questions before this is build-ready

1. Fall Stats rate columns: auto-calculated or typed as-is?
2. Does the Trackman CSV export already include plate_x/plate_z for heat maps, or is fall-phase data coming in a different shape?
3. What fields actually belong in Motor Preferences Profile and Maven Profile?
