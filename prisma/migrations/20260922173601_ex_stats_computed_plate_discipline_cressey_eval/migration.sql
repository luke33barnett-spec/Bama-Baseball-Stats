-- AlterTable
ALTER TABLE "fall_stat_entries" ADD COLUMN     "ex" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "ex_opp" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "ex_pct" DOUBLE PRECISION,
ADD COLUMN     "poor_decisions" INTEGER,
ADD COLUMN     "quality_abs" INTEGER,
ADD COLUMN     "total_pitches" INTEGER;

-- CreateTable
CREATE TABLE "cressey_eval_profile" (
    "id" TEXT NOT NULL,
    "player_id" TEXT NOT NULL,
    "data" JSONB NOT NULL DEFAULT '{}',
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cressey_eval_profile_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "cressey_eval_profile_player_id_key" ON "cressey_eval_profile"("player_id");

-- AddForeignKey
ALTER TABLE "cressey_eval_profile" ADD CONSTRAINT "cressey_eval_profile_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("id") ON DELETE CASCADE ON UPDATE CASCADE;
