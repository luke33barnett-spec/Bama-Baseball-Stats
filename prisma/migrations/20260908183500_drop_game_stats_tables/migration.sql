/*
  Warnings:

  - You are about to drop the `hitter_game_stats` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `pitcher_game_stats` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "hitter_game_stats" DROP CONSTRAINT "hitter_game_stats_import_batch_id_fkey";

-- DropForeignKey
ALTER TABLE "hitter_game_stats" DROP CONSTRAINT "hitter_game_stats_player_id_fkey";

-- DropForeignKey
ALTER TABLE "pitcher_game_stats" DROP CONSTRAINT "pitcher_game_stats_import_batch_id_fkey";

-- DropForeignKey
ALTER TABLE "pitcher_game_stats" DROP CONSTRAINT "pitcher_game_stats_player_id_fkey";

-- DropTable
DROP TABLE "hitter_game_stats";

-- DropTable
DROP TABLE "pitcher_game_stats";
