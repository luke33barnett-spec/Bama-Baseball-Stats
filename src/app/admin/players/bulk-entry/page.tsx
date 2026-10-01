import Link from "next/link";
import { BulkEntryTabs } from "@/components/BulkEntryTabs";
import SheetSyncForm from "@/components/SheetSyncForm";

export default function HitterSheetSyncPage() {
  return (
    <div>
      <div className="page-header">
        <div className="eyebrow">Roster</div>
        <h1>Hitter Sheet Sync</h1>
        <p className="subtitle">
          Hitter stats come from the Google Sheet now, not manual entry — see each player&apos;s profile to edit a
          synced entry if something&apos;s off. <Link href="/admin/players">Back to Players</Link>
        </p>
      </div>

      <BulkEntryTabs active="hitting" />

      <div className="card card-section">
        <SheetSyncForm />
      </div>
    </div>
  );
}
