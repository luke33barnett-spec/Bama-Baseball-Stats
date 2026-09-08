-- CreateTable
CREATE TABLE "hitter_game_stats" (
    "id" TEXT NOT NULL,
    "player_id" TEXT NOT NULL,
    "import_batch_id" TEXT NOT NULL,
    "session_date" TIMESTAMP(3) NOT NULL,
    "opponent_label" TEXT NOT NULL,
    "pa" INTEGER NOT NULL DEFAULT 0,
    "ab" INTEGER NOT NULL DEFAULT 0,
    "h" INTEGER NOT NULL DEFAULT 0,
    "doubles" INTEGER NOT NULL DEFAULT 0,
    "triples" INTEGER NOT NULL DEFAULT 0,
    "hr" INTEGER NOT NULL DEFAULT 0,
    "bb" INTEGER NOT NULL DEFAULT 0,
    "hbp" INTEGER NOT NULL DEFAULT 0,
    "so" INTEGER NOT NULL DEFAULT 0,
    "rbi" INTEGER NOT NULL DEFAULT 0,
    "avg" DOUBLE PRECISION,
    "obp" DOUBLE PRECISION,
    "slg" DOUBLE PRECISION,
    "ops" DOUBLE PRECISION,

    CONSTRAINT "hitter_game_stats_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pitcher_game_stats" (
    "id" TEXT NOT NULL,
    "player_id" TEXT NOT NULL,
    "import_batch_id" TEXT NOT NULL,
    "session_date" TIMESTAMP(3) NOT NULL,
    "opponent_label" TEXT NOT NULL,
    "outs_recorded" INTEGER NOT NULL DEFAULT 0,
    "hits" INTEGER NOT NULL DEFAULT 0,
    "walks" INTEGER NOT NULL DEFAULT 0,
    "strikeouts" INTEGER NOT NULL DEFAULT 0,
    "hit_batters" INTEGER NOT NULL DEFAULT 0,
    "runs" INTEGER NOT NULL DEFAULT 0,
    "era" DOUBLE PRECISION,
    "whip" DOUBLE PRECISION,

    CONSTRAINT "pitcher_game_stats_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "hitter_game_stats_player_id_idx" ON "hitter_game_stats"("player_id");

-- CreateIndex
CREATE INDEX "pitcher_game_stats_player_id_idx" ON "pitcher_game_stats"("player_id");

-- AddForeignKey
ALTER TABLE "hitter_game_stats" ADD CONSTRAINT "hitter_game_stats_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hitter_game_stats" ADD CONSTRAINT "hitter_game_stats_import_batch_id_fkey" FOREIGN KEY ("import_batch_id") REFERENCES "import_batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pitcher_game_stats" ADD CONSTRAINT "pitcher_game_stats_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pitcher_game_stats" ADD CONSTRAINT "pitcher_game_stats_import_batch_id_fkey" FOREIGN KEY ("import_batch_id") REFERENCES "import_batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;
