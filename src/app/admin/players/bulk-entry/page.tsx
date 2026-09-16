import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { addBulkFallStatEntries } from "@/app/admin/players/actions";
import { BULK_FALL_STAT_FIELDS } from "@/lib/fallStats";
import { classifyByPosition } from "@/lib/playerRole";
import { BulkEntryTabs } from "@/components/BulkEntryTabs";

const FIELD_LABEL: Record<(typeof BULK_FALL_STAT_FIELDS)[number], string> = {
  pa: "PA",
  ab: "AB",
  r: "R",
  h: "H",
  doubles: "2B",
  triples: "3B",
  hr: "HR",
  rbi: "RBI",
  so: "SO",
  sb: "SB",
  cs: "CS",
  po: "PO",
  hbp: "HBP",
  sac: "SAC",
  bb: "BB",
};

const INT_PLATE_FIELDS = [
  ["pitchesOutOfZone", "Pitches OOZ"],
  ["swingsOutOfZone", "Swings OOZ"],
  ["heartPitches", "Heart Pitches"],
  ["heartSwings", "Heart Swings"],
] as const;

const PCT_PLATE_FIELDS = [
  ["chaseRate", "Chase %"],
  ["movedOnRate", "Moved-On %"],
  ["overallZonePct", "Zone %"],
  ["qualityAtBatPct", "Quality AB %"],
] as const;

export default async function BulkFallStatEntryPage() {
  const allActive = await prisma.player.findMany({
    where: { active: true },
    orderBy: [{ jerseyNumber: "asc" }, { lastName: "asc" }],
  });
  const players = allActive.filter((p) => classifyByPosition(p.position).isHitter);

  return (
    <div>
      <div className="page-header">
        <div className="eyebrow">Roster</div>
        <h1>Bulk Scrimmage Entry</h1>
        <p className="subtitle">
          One scrimmage, the whole roster at once — check off who played and fill in their line. <Link href="/admin/players">Back to Players</Link>
        </p>
      </div>

      <BulkEntryTabs active="hitting" />

      <form action={addBulkFallStatEntries}>
        <div className="card card-section">
          <div className="form-grid" style={{ maxWidth: 480 }}>
            <label className="field">
              Scrimmage
              <input className="input" name="scrimmageLabel" required />
            </label>
            <label className="field">
              Date
              <input className="input" name="gameDate" type="date" required />
            </label>
            <label className="field">
              Entered by
              <input className="input" name="enteredBy" />
            </label>
          </div>
        </div>

        <div className="card card-section">
          <p className="muted" style={{ fontSize: 13, marginBottom: 12 }}>
            Only checked rows are saved — leave a player unchecked if they didn&apos;t play. Rate stats
            (AVG/OBP/SLG/OPS/K%/BB%) are auto-calculated from these counts, same as the single-entry form. Chase
            %/Moved-On %/Zone %/Quality AB % are entered as percentages (e.g. 32 for 32%). Use the single-entry form
            afterward for a specific rate override.
          </p>
          <div className="table-wrap">
            <table className="stats-table">
              <thead>
                <tr>
                  <th>Played</th>
                  <th>#</th>
                  <th>Name</th>
                  {BULK_FALL_STAT_FIELDS.map((f) => (
                    <th key={f}>{FIELD_LABEL[f]}</th>
                  ))}
                  {INT_PLATE_FIELDS.map(([f, label]) => (
                    <th key={f}>{label}</th>
                  ))}
                  {PCT_PLATE_FIELDS.map(([f, label]) => (
                    <th key={f}>{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {players.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <input type="checkbox" name={`played_${p.id}`} />
                    </td>
                    <td>{p.jerseyNumber ?? "-"}</td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      {p.firstName} {p.lastName}
                    </td>
                    {BULK_FALL_STAT_FIELDS.map((f) => (
                      <td key={f}>
                        <input
                          className="input"
                          name={`${f}_${p.id}`}
                          type="number"
                          defaultValue={0}
                          style={{ width: 48, padding: "4px 6px" }}
                        />
                      </td>
                    ))}
                    {INT_PLATE_FIELDS.map(([f]) => (
                      <td key={f}>
                        <input className="input" name={`${f}_${p.id}`} type="number" style={{ width: 48, padding: "4px 6px" }} />
                      </td>
                    ))}
                    {PCT_PLATE_FIELDS.map(([f]) => (
                      <td key={f}>
                        <input
                          className="input"
                          name={`${f}_${p.id}`}
                          type="number"
                          step="0.1"
                          min={0}
                          max={100}
                          style={{ width: 52, padding: "4px 6px" }}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
                {players.length === 0 && (
                  <tr>
                    <td colSpan={3 + BULK_FALL_STAT_FIELDS.length + INT_PLATE_FIELDS.length + PCT_PLATE_FIELDS.length} className="empty-cell">
                      No active hitters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <button type="submit" className="btn btn-primary" style={{ marginTop: 16 }}>
            Save entries
          </button>
        </div>
      </form>
    </div>
  );
}
