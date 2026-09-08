/*
  Warnings:

  - You are about to drop the column `ex` on the `fall_stat_entries` table. All the data in the column will be lost.
  - You are about to drop the column `ex_opp` on the `fall_stat_entries` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "fall_stat_entries" DROP COLUMN "ex",
DROP COLUMN "ex_opp";
