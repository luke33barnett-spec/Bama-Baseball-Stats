import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { addBulkFallStatEntries } from "@/app/admin/players/actions";
import { BULK_FALL_STAT_FIELDS, BULK_PLATE_DISCIPLINE_FIELDS } from "@/lib/fallStats";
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
  bb: "BB",
  so: "SO",
  sb: "SB",
  cs: "CS",
  po: "PO",
  hbp: "HBP",
  sac: "SAC",
  ex: "EX",
  exOpp: "EX OPP",
};

const PLATE_DISCIPLINE_LABEL: Record<(typeof BULK_PLATE_DISCIPLINE_FIELDS)[number], string> = {
  pitchesOutOfZone: "Pitches OOZ",
  swingsOutOfZone: "Swings OOZ",
  heartPitches: "Heart Pitches",
  heartSwings: "Heart Swings",
  totalPitches: "Total Pitches",
  poorDecisions: "Poor Decisions",
  qualityAbs: "QAB",
};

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
            (AVG/OBP/SLG/OPS/K%/BB%/EX%) and plate-discipline rates (Chase Rate/Moved On %/Overall Zone %/QAB%) are
            all auto-calculated from these counts, same as the single-entry form. Use the single-entry form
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
                  {BULK_PLATE_DISCIPLINE_FIELDS.map((f) => (
                    <th key={f}>{PLATE_DISCIPLINE_LABEL[f]}</th>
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
                    {BULK_PLATE_DISCIPLINE_FIELDS.map((f) => (
                      <td key={f}>
                        <input className="input" name={`${f}_${p.id}`} type="number" style={{ width: 48, padding: "4px 6px" }} />
                      </td>
                    ))}
                  </tr>
                ))}
                {players.length === 0 && (
                  <tr>
                    <td colSpan={3 + BULK_FALL_STAT_FIELDS.length + BULK_PLATE_DISCIPLINE_FIELDS.length} className="empty-cell">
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
