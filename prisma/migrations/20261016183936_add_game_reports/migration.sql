-- CreateEnum
CREATE TYPE "GameReportRole" AS ENUM ('hitting', 'pitching');

-- CreateTable
CREATE TABLE "game_reports" (
    "id" TEXT NOT NULL,
    "player_id" TEXT NOT NULL,
    "import_batch_id" TEXT NOT NULL,
    "session_date" TIMESTAMP(3) NOT NULL,
    "opponent_label" TEXT,
    "role" "GameReportRole" NOT NULL,
    "pdf" BYTEA NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "game_reports_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "game_reports_player_id_idx" ON "game_reports"("player_id");

-- CreateIndex
CREATE UNIQUE INDEX "game_reports_player_id_session_date_role_import_batch_id_key" ON "game_reports"("player_id", "session_date", "role", "import_batch_id");

-- AddForeignKey
ALTER TABLE "game_reports" ADD CONSTRAINT "game_reports_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "game_reports" ADD CONSTRAINT "game_reports_import_batch_id_fkey" FOREIGN KEY ("import_batch_id") REFERENCES "import_batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;
