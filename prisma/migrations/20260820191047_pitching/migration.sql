-- CreateTable
CREATE TABLE "pitching_game_entries" (
    "id" TEXT NOT NULL,
    "player_id" TEXT NOT NULL,
    "opponent_label" TEXT NOT NULL,
    "game_date" TIMESTAMP(3) NOT NULL,
    "entered_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "outs_recorded" INTEGER NOT NULL,
    "pitches" INTEGER,
    "batters_faced" INTEGER,
    "hits" INTEGER NOT NULL DEFAULT 0,
    "runs" INTEGER NOT NULL DEFAULT 0,
    "earned_runs" INTEGER NOT NULL DEFAULT 0,
    "walks" INTEGER NOT NULL DEFAULT 0,
    "strikeouts" INTEGER NOT NULL DEFAULT 0,
    "home_runs_allowed" INTEGER NOT NULL DEFAULT 0,
    "hit_batters" INTEGER NOT NULL DEFAULT 0,
    "era" DOUBLE PRECISION,
    "whip" DOUBLE PRECISION,
    "rates_overridden" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "pitching_game_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pitcher_pitch_type_sessions" (
    "id" TEXT NOT NULL,
    "player_id" TEXT NOT NULL,
    "import_batch_id" TEXT NOT NULL,
    "session_date" TIMESTAMP(3) NOT NULL,
    "pitch_type" TEXT NOT NULL,
    "usage_pct" DOUBLE PRECISION,
    "velocity_avg" DOUBLE PRECISION,
    "spin_rate_avg" DOUBLE PRECISION,
    "induced_vert_break_avg" DOUBLE PRECISION,
    "horz_break_avg" DOUBLE PRECISION,
    "release_height_avg" DOUBLE PRECISION,
    "extension_avg" DOUBLE PRECISION,
    "vaa_avg" DOUBLE PRECISION,
    "zone_pct" DOUBLE PRECISION,
    "whiff_pct" DOUBLE PRECISION,

    CONSTRAINT "pitcher_pitch_type_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pitcher_pitch_events" (
    "id" TEXT NOT NULL,
    "player_id" TEXT NOT NULL,
    "import_batch_id" TEXT NOT NULL,
    "session_date" TIMESTAMP(3) NOT NULL,
    "plate_x" DOUBLE PRECISION NOT NULL,
    "plate_z" DOUBLE PRECISION NOT NULL,
    "pitch_type" TEXT,
    "pitch_call" TEXT,
    "play_result" TEXT,
    "batter_side" TEXT,
    "velocity" DOUBLE PRECISION,
    "spin_rate" DOUBLE PRECISION,
    "exit_velocity" DOUBLE PRECISION,
    "is_swing" BOOLEAN NOT NULL DEFAULT false,
    "is_miss" BOOLEAN NOT NULL DEFAULT false,
    "is_chase" BOOLEAN NOT NULL DEFAULT false,
    "is_in_zone" BOOLEAN NOT NULL DEFAULT false,
    "is_strike" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "pitcher_pitch_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "pitching_game_entries_player_id_idx" ON "pitching_game_entries"("player_id");

-- CreateIndex
CREATE INDEX "pitcher_pitch_type_sessions_player_id_idx" ON "pitcher_pitch_type_sessions"("player_id");

-- CreateIndex
CREATE INDEX "pitcher_pitch_events_player_id_idx" ON "pitcher_pitch_events"("player_id");

-- AddForeignKey
ALTER TABLE "pitching_game_entries" ADD CONSTRAINT "pitching_game_entries_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pitcher_pitch_type_sessions" ADD CONSTRAINT "pitcher_pitch_type_sessions_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pitcher_pitch_type_sessions" ADD CONSTRAINT "pitcher_pitch_type_sessions_import_batch_id_fkey" FOREIGN KEY ("import_batch_id") REFERENCES "import_batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pitcher_pitch_events" ADD CONSTRAINT "pitcher_pitch_events_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pitcher_pitch_events" ADD CONSTRAINT "pitcher_pitch_events_import_batch_id_fkey" FOREIGN KEY ("import_batch_id") REFERENCES "import_batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;
