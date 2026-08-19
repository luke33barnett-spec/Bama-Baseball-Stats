-- CreateEnum
CREATE TYPE "ImportDataType" AS ENUM ('trackman_csv');

-- CreateEnum
CREATE TYPE "ImportStatus" AS ENUM ('processed', 'processed_with_warnings', 'failed');

-- CreateTable
CREATE TABLE "players" (
    "id" TEXT NOT NULL,
    "first_name" TEXT NOT NULL,
    "last_name" TEXT NOT NULL,
    "jersey_number" INTEGER,
    "class_year" TEXT,
    "position" TEXT,
    "login_identifier" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "trackman_id" TEXT,

    CONSTRAINT "players_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fall_stat_entries" (
    "id" TEXT NOT NULL,
    "player_id" TEXT NOT NULL,
    "scrimmage_label" TEXT NOT NULL,
    "game_date" TIMESTAMP(3) NOT NULL,
    "entered_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "pa" INTEGER NOT NULL DEFAULT 0,
    "ab" INTEGER NOT NULL DEFAULT 0,
    "r" INTEGER NOT NULL DEFAULT 0,
    "h" INTEGER NOT NULL DEFAULT 0,
    "doubles" INTEGER NOT NULL DEFAULT 0,
    "triples" INTEGER NOT NULL DEFAULT 0,
    "hr" INTEGER NOT NULL DEFAULT 0,
    "rbi" INTEGER NOT NULL DEFAULT 0,
    "so" INTEGER NOT NULL DEFAULT 0,
    "sb" INTEGER NOT NULL DEFAULT 0,
    "cs" INTEGER NOT NULL DEFAULT 0,
    "po" INTEGER NOT NULL DEFAULT 0,
    "hbp" INTEGER NOT NULL DEFAULT 0,
    "sac" INTEGER NOT NULL DEFAULT 0,
    "bb" INTEGER NOT NULL DEFAULT 0,
    "ex" INTEGER,
    "ex_opp" INTEGER,
    "avg" DOUBLE PRECISION,
    "obp" DOUBLE PRECISION,
    "slg" DOUBLE PRECISION,
    "ops" DOUBLE PRECISION,
    "k_pct" DOUBLE PRECISION,
    "bb_pct" DOUBLE PRECISION,
    "rates_overridden" BOOLEAN NOT NULL DEFAULT false,
    "pitches_out_of_zone" INTEGER,
    "swings_out_of_zone" INTEGER,
    "chase_rate" DOUBLE PRECISION,
    "heart_pitches" INTEGER,
    "heart_swings" INTEGER,
    "moved_on_rate" DOUBLE PRECISION,
    "overall_zone_pct" DOUBLE PRECISION,
    "quality_at_bat_pct" DOUBLE PRECISION,

    CONSTRAINT "fall_stat_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "import_batches" (
    "id" TEXT NOT NULL,
    "data_type" "ImportDataType" NOT NULL,
    "source_filename" TEXT NOT NULL,
    "uploaded_by" TEXT,
    "uploaded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "row_count" INTEGER NOT NULL DEFAULT 0,
    "status" "ImportStatus" NOT NULL DEFAULT 'processed',

    CONSTRAINT "import_batches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hitter_pitch_rates" (
    "id" TEXT NOT NULL,
    "player_id" TEXT NOT NULL,
    "import_batch_id" TEXT NOT NULL,
    "session_date" TIMESTAMP(3) NOT NULL,
    "swing_pct" DOUBLE PRECISION,
    "miss_pct" DOUBLE PRECISION,
    "contact_pct" DOUBLE PRECISION,
    "chase_pct" DOUBLE PRECISION,
    "in_zone_whiff_pct" DOUBLE PRECISION,

    CONSTRAINT "hitter_pitch_rates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hitter_exit_data" (
    "id" TEXT NOT NULL,
    "player_id" TEXT NOT NULL,
    "import_batch_id" TEXT NOT NULL,
    "session_date" TIMESTAMP(3) NOT NULL,
    "exit_velocity_avg" DOUBLE PRECISION,
    "exit_velocity_90th" DOUBLE PRECISION,
    "launch_angle_avg" DOUBLE PRECISION,
    "hit_95_pct" DOUBLE PRECISION,
    "barrel_pct" DOUBLE PRECISION,
    "max_exit_velocity" DOUBLE PRECISION,
    "hard_hit_pct" DOUBLE PRECISION,

    CONSTRAINT "hitter_exit_data_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hitter_bat_tracking" (
    "id" TEXT NOT NULL,
    "player_id" TEXT NOT NULL,
    "import_batch_id" TEXT NOT NULL,
    "session_date" TIMESTAMP(3) NOT NULL,
    "bat_speed" DOUBLE PRECISION,
    "bat_attack_angle" DOUBLE PRECISION,
    "bat_impact_angle" DOUBLE PRECISION,

    CONSTRAINT "hitter_bat_tracking_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pitch_events" (
    "id" TEXT NOT NULL,
    "player_id" TEXT NOT NULL,
    "import_batch_id" TEXT NOT NULL,
    "session_date" TIMESTAMP(3) NOT NULL,
    "plate_x" DOUBLE PRECISION NOT NULL,
    "plate_z" DOUBLE PRECISION NOT NULL,
    "pitch_type" TEXT,
    "pitch_call" TEXT,
    "play_result" TEXT,
    "exit_velocity" DOUBLE PRECISION,
    "launch_angle" DOUBLE PRECISION,
    "is_swing" BOOLEAN NOT NULL DEFAULT false,
    "is_miss" BOOLEAN NOT NULL DEFAULT false,
    "is_chase" BOOLEAN NOT NULL DEFAULT false,
    "is_barrel" BOOLEAN NOT NULL DEFAULT false,
    "is_in_zone" BOOLEAN NOT NULL DEFAULT false,
    "slg_value" DOUBLE PRECISION,

    CONSTRAINT "pitch_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "motor_preferences_profile" (
    "id" TEXT NOT NULL,
    "player_id" TEXT NOT NULL,
    "data" JSONB NOT NULL DEFAULT '{}',
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "motor_preferences_profile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "maven_profile" (
    "id" TEXT NOT NULL,
    "player_id" TEXT NOT NULL,
    "data" JSONB NOT NULL DEFAULT '{}',
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "maven_profile_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "players_login_identifier_key" ON "players"("login_identifier");

-- CreateIndex
CREATE UNIQUE INDEX "players_trackman_id_key" ON "players"("trackman_id");

-- CreateIndex
CREATE INDEX "fall_stat_entries_player_id_idx" ON "fall_stat_entries"("player_id");

-- CreateIndex
CREATE INDEX "hitter_pitch_rates_player_id_idx" ON "hitter_pitch_rates"("player_id");

-- CreateIndex
CREATE INDEX "hitter_exit_data_player_id_idx" ON "hitter_exit_data"("player_id");

-- CreateIndex
CREATE INDEX "hitter_bat_tracking_player_id_idx" ON "hitter_bat_tracking"("player_id");

-- CreateIndex
CREATE INDEX "pitch_events_player_id_idx" ON "pitch_events"("player_id");

-- CreateIndex
CREATE UNIQUE INDEX "motor_preferences_profile_player_id_key" ON "motor_preferences_profile"("player_id");

-- CreateIndex
CREATE UNIQUE INDEX "maven_profile_player_id_key" ON "maven_profile"("player_id");

-- AddForeignKey
ALTER TABLE "fall_stat_entries" ADD CONSTRAINT "fall_stat_entries_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hitter_pitch_rates" ADD CONSTRAINT "hitter_pitch_rates_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hitter_pitch_rates" ADD CONSTRAINT "hitter_pitch_rates_import_batch_id_fkey" FOREIGN KEY ("import_batch_id") REFERENCES "import_batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hitter_exit_data" ADD CONSTRAINT "hitter_exit_data_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hitter_exit_data" ADD CONSTRAINT "hitter_exit_data_import_batch_id_fkey" FOREIGN KEY ("import_batch_id") REFERENCES "import_batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hitter_bat_tracking" ADD CONSTRAINT "hitter_bat_tracking_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hitter_bat_tracking" ADD CONSTRAINT "hitter_bat_tracking_import_batch_id_fkey" FOREIGN KEY ("import_batch_id") REFERENCES "import_batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pitch_events" ADD CONSTRAINT "pitch_events_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pitch_events" ADD CONSTRAINT "pitch_events_import_batch_id_fkey" FOREIGN KEY ("import_batch_id") REFERENCES "import_batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "motor_preferences_profile" ADD CONSTRAINT "motor_preferences_profile_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "maven_profile" ADD CONSTRAINT "maven_profile_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("id") ON DELETE CASCADE ON UPDATE CASCADE;
