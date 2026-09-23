import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { addBulkPitchingEntries } from "@/app/admin/players/actions";
import { BULK_PITCHING_COUNT_FIELDS } from "@/lib/pitchingStats";
import { classifyByPosition } from "@/lib/playerRole";
import { BulkEntryTabs } from "@/components/BulkEntryTabs";
import { PitchingBulkPlayedCells } from "@/components/PitchingBulkPlayedCells";

const FIELD_LABEL: Record<(typeof BULK_PITCHING_COUNT_FIELDS)[number], string> = {
  hits: "H",
  doublesAllowed: "2B",
  triplesAllowed: "3B",
  homeRunsAllowed: "HR",
  strikeouts: "K",
  walks: "BB",
  hitBatters: "HBP",
  sacrificesAllowed: "SAC",
};

export default async function BulkPitchingEntryPage() {
  const allActive = await prisma.player.findMany({
    where: { active: true },
    orderBy: [{ jerseyNumber: "asc" }, { lastName: "asc" }],
  });
  const players = allActive.filter((p) => classifyByPosition(p.position).isPitcher);

  const colCount = 3 + 3 + BULK_PITCHING_COUNT_FIELDS.length + 2; // Played, #, Name, App, IP-whole, IP-partial, counts, BF, ER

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
            from IP/H/BB. ER and Batters Faced are optional — enter ER to auto-calculate ERA, and Batters Faced to
            auto-calculate BAA and K-BB%; leave either blank if unknown rather than guessing. SAC (sacrifices
            allowed) feeds into that same BAA calculation — a sacrifice doesn&apos;t count as an at-bat, so it&apos;s
            subtracted out of Batters Faced the same way it&apos;s subtracted from a hitter&apos;s AVG; leave it at 0
            if there wasn&apos;t one. Zone%/Chase%/Whiff% aren&apos;t entered here at all — they&apos;re pulled in
            automatically from this pitcher&apos;s Trackman CSV data on this same date, if any has been uploaded. Use
            the single-entry form afterward for a specific rate override.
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
                  <th>BF</th>
                  <th>ER</th>
                </tr>
              </thead>
              <tbody>
                {players.map((p) => (
                  <tr key={p.id}>
                    <PitchingBulkPlayedCells playerId={p.id} jerseyNumber={p.jerseyNumber} name={`${p.firstName} ${p.lastName}`} />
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
                      <input className="input" name={`battersFaced_${p.id}`} type="number" min={0} style={{ width: 44, padding: "4px 6px" }} />
                    </td>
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
