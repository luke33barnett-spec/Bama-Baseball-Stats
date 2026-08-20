-- AlterTable
ALTER TABLE "import_batches" ADD COLUMN     "source_file" BYTEA;

-- AlterTable
ALTER TABLE "pitching_game_entries" ADD COLUMN     "import_batch_id" TEXT;

-- AddForeignKey
ALTER TABLE "pitching_game_entries" ADD CONSTRAINT "pitching_game_entries_import_batch_id_fkey" FOREIGN KEY ("import_batch_id") REFERENCES "import_batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;
