-- DropForeignKey
ALTER TABLE "pitching_game_entries" DROP CONSTRAINT "pitching_game_entries_import_batch_id_fkey";

-- AddForeignKey
ALTER TABLE "pitching_game_entries" ADD CONSTRAINT "pitching_game_entries_import_batch_id_fkey" FOREIGN KEY ("import_batch_id") REFERENCES "import_batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;
