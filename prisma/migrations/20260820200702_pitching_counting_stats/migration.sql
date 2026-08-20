-- AlterTable
ALTER TABLE "pitching_game_entries" ADD COLUMN     "baa" DOUBLE PRECISION,
ADD COLUMN     "caught_stealing" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "doubles_allowed" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "sacrifices_allowed" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "stolen_bases_allowed" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "triples_allowed" INTEGER NOT NULL DEFAULT 0;
