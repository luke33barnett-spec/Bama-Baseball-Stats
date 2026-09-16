import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { addBulkFallStatEntries } from "@/app/admin/players/actions";
import { BULK_FALL_STAT_FIELDS } from "@/lib/fallStats";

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

export default async function BulkFallStatEntryPage() {
  const players = await prisma.player.findMany({
    where: { active: true },
    orderBy: [{ jerseyNumber: "asc" }, { lastName: "asc" }],
  });

  return (
    <div>
      <div className="page-header">
        <div className="eyebrow">Roster</div>
        <h1>Bulk Scrimmage Entry</h1>
        <p className="subtitle">
          One scrimmage, the whole roster at once — check off who played and fill in their line. <Link href="/admin/players">Back to Players</Link>
        </p>
      </div>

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
            (AVG/OBP/SLG/OPS/K%/BB%) are auto-calculated from these counts, same as the single-entry form; use that
            form afterward to override one player&apos;s rates or add plate-discipline detail (chase rate, zone %,
            etc.) for a specific line.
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
                  </tr>
                ))}
                {players.length === 0 && (
                  <tr>
                    <td colSpan={3 + BULK_FALL_STAT_FIELDS.length} className="empty-cell">
                      No active players.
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
