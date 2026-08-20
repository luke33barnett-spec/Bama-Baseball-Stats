-- AlterTable
ALTER TABLE "players" ADD COLUMN "trackman_pitcher_id" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "players_trackman_pitcher_id_key" ON "players"("trackman_pitcher_id");
