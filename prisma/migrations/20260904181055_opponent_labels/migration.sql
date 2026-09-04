-- AlterTable
ALTER TABLE "hitter_bat_tracking" ADD COLUMN     "opponent_label" TEXT;

-- AlterTable
ALTER TABLE "hitter_exit_data" ADD COLUMN     "opponent_label" TEXT;

-- AlterTable
ALTER TABLE "hitter_pitch_rates" ADD COLUMN     "opponent_label" TEXT;

-- AlterTable
ALTER TABLE "pitcher_pitch_type_sessions" ADD COLUMN     "opponent_label" TEXT;
