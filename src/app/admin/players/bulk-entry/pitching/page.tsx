import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { addBulkPitchingEntries } from "@/app/admin/players/actions";
import { BULK_PITCHING_COUNT_FIELDS } from "@/lib/pitchingStats";
import { classifyByPosition } from "@/lib/playerRole";
import { BulkEntryTabs } from "@/components/BulkEntryTabs";

const FIELD_LABEL: Record<(typeof BULK_PITCHING_COUNT_FIELDS)[number], string> = {
  hits: "H",
  doublesAllowed: "2B",
  triplesAllowed: "3B",
  homeRunsAllowed: "HR",
  strikeouts: "K",
  walks: "BB",
  hitBatters: "HBP",
};

export default async function BulkPitchingEntryPage() {
  const allActive = await prisma.player.findMany({
    where: { active: true },
    orderBy: [{ jerseyNumber: "asc" }, { lastName: "asc" }],
  });
  const players = allActive.filter((p) => classifyByPosition(p.position).isPitcher);

  const colCount = 3 + 3 + BULK_PITCHING_COUNT_FIELDS.length + 1; // Played, #, Name, App, IP-whole, IP-partial, counts, ER

  return (
    <div>
      <div className="page-header">
        <div className="eyebrow">Roster</div>
        <h1>Bulk Scrimmage Entry</h1>
        <p className="subtitle">
          One scrimmage, the whole pitching staff at once — check off who pitched and fill in their line.{" "}
          <Link href="/admin/players">Back to Players</Link>
        </p>
      </div>

      <BulkEntryTabs active="pitching" />

      <form action={addBulkPitchingEntries}>
        <div className="card card-section">
          <div className="form-grid" style={{ maxWidth: 480 }}>
            <label className="field">
              Opponent
              <input className="input" name="opponentLabel" required />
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
            Only checked rows are saved — leave a pitcher unchecked if they didn&apos;t appear. WHIP auto-calculates
            from IP/H/BB. ER is optional — enter it to auto-calculate ERA too; leave it blank if unknown rather than
            guessing. Use the single-entry form afterward for BAA/K-BB%/zone data or a specific rate override.
          </p>
          <div className="table-wrap">
            <table className="stats-table">
              <thead>
                <tr>
                  <th>Played</th>
                  <th>#</th>
                  <th>Name</th>
                  <th>App</th>
                  <th>IP</th>
                  <th>+outs</th>
                  {BULK_PITCHING_COUNT_FIELDS.map((f) => (
                    <th key={f}>{FIELD_LABEL[f]}</th>
                  ))}
                  <th>ER</th>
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
                    <td>
                      <input
                        className="input"
                        name={`appearances_${p.id}`}
                        type="number"
                        defaultValue={1}
                        min={1}
                        style={{ width: 44, padding: "4px 6px" }}
                      />
                    </td>
                    <td>
                      <input
                        className="input"
                        name={`ipWhole_${p.id}`}
                        type="number"
                        defaultValue={0}
                        min={0}
                        style={{ width: 44, padding: "4px 6px" }}
                      />
                    </td>
                    <td>
                      <input
                        className="input"
                        name={`ipPartial_${p.id}`}
                        type="number"
                        defaultValue={0}
                        min={0}
                        max={2}
                        style={{ width: 44, padding: "4px 6px" }}
                      />
                    </td>
                    {BULK_PITCHING_COUNT_FIELDS.map((f) => (
                      <td key={f}>
                        <input
                          className="input"
                          name={`${f}_${p.id}`}
                          type="number"
                          defaultValue={0}
                          style={{ width: 44, padding: "4px 6px" }}
                        />
                      </td>
                    ))}
                    <td>
                      <input className="input" name={`earnedRuns_${p.id}`} type="number" min={0} style={{ width: 44, padding: "4px 6px" }} />
                    </td>
                  </tr>
                ))}
                {players.length === 0 && (
                  <tr>
                    <td colSpan={colCount} className="empty-cell">
                      No active pitchers.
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
