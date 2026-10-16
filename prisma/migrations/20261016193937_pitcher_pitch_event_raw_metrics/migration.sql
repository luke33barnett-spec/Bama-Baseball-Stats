-- AlterTable
ALTER TABLE "pitcher_pitch_events" ADD COLUMN     "extension" DOUBLE PRECISION,
ADD COLUMN     "horz_break" DOUBLE PRECISION,
ADD COLUMN     "induced_vert_break" DOUBLE PRECISION,
ADD COLUMN     "launch_angle" DOUBLE PRECISION,
ADD COLUMN     "release_height" DOUBLE PRECISION,
ADD COLUMN     "tilt_degrees" DOUBLE PRECISION,
ADD COLUMN     "vaa" DOUBLE PRECISION;
