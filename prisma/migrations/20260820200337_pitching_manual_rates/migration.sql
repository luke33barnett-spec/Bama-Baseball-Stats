-- AlterTable
ALTER TABLE "pitching_game_entries" ADD COLUMN     "balls" INTEGER,
ADD COLUMN     "chase_pct" DOUBLE PRECISION,
ADD COLUMN     "kbb_pct" DOUBLE PRECISION,
ADD COLUMN     "pitches_in_zone" INTEGER,
ADD COLUMN     "pitches_out_of_zone" INTEGER,
ADD COLUMN     "strikes_thrown" INTEGER,
ADD COLUMN     "swings" INTEGER,
ADD COLUMN     "swings_out_of_zone" INTEGER,
ADD COLUMN     "whiff_pct" DOUBLE PRECISION,
ADD COLUMN     "whiffs" INTEGER,
ADD COLUMN     "zone_pct" DOUBLE PRECISION;
