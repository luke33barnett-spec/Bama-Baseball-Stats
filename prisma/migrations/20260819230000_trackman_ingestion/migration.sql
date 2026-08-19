-- AlterEnum
BEGIN;
CREATE TYPE "ImportDataType_new" AS ENUM ('trackman_csv');
ALTER TABLE "import_batches" ALTER COLUMN "data_type" TYPE "ImportDataType_new" USING ("data_type"::text::"ImportDataType_new");
ALTER TYPE "ImportDataType" RENAME TO "ImportDataType_old";
ALTER TYPE "ImportDataType_new" RENAME TO "ImportDataType";
DROP TYPE "ImportDataType_old";
COMMIT;

-- AlterTable
ALTER TABLE "players" ADD COLUMN     "trackman_id" TEXT,
ALTER COLUMN "jersey_number" DROP NOT NULL;

-- AlterTable
ALTER TABLE "pitch_events" ADD COLUMN     "launch_angle" DOUBLE PRECISION,
ADD COLUMN     "pitch_call" TEXT,
ADD COLUMN     "play_result" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "players_trackman_id_key" ON "players"("trackman_id");

