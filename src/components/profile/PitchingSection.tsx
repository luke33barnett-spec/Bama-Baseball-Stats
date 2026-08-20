import { PitchingGameEntry, PitcherPitchTypeSession, PitcherPitchEvent } from "@/generated/prisma/client";
import { computePitchingRates, outsToInnings } from "@/lib/pitchingStats";
import { addPitchingGameEntry } from "@/app/admin/players/[id]/actions";
import HeatMap, { HeatMapPoint } from "@/components/HeatMap";
import { fmt, fmtDate, SimpleTable } from "@/components/profile/shared";

function fmtIP(outs: number): string {
  return outsToInnings(outs).toFixed(1);
}

export default function PitchingSection({
  playerId,
  pitchingGameEntries,
  pitcherPitchTypes,
  pitcherPitchEvents,
  editable,
}: {
  playerId: string;
  pitchingGameEntries: PitchingGameEntry[];
  pitcherPitchTypes: PitcherPitchTypeSession[];
  pitcherPitchEvents: PitcherPitchEvent[];
  editable: boolean;
}) {
  const totals = pitchingGameEntries.reduce(
    (acc, e) => ({
      outs: acc.outs + e.outsRecorded,
      hits: acc.hits + e.hits,
      runs: acc.runs + e.runs,
      earnedRuns: acc.earnedRuns + e.earnedRuns,
      walks: acc.walks + e.walks,
      strikeouts: acc.strikeouts + e.strikeouts,
      homeRunsAllowed: acc.homeRunsAllowed + e.homeRunsAllowed,
    }),
    { outs: 0, hits: 0, runs: 0, earnedRuns: 0, walks: 0, strikeouts: 0, homeRunsAllowed: 0 }
  );
  const seasonRates = computePitchingRates(totals.outs, totals.earnedRuns, totals.walks, totals.hits);
  const addEntry = addPitchingGameEntry.bind(null, playerId);

  const heatMapPoints: HeatMapPoint[] = pitcherPitchEvents.map((p) => ({
    id: p.id,
    plateX: p.plateX,
    plateZ: p.plateZ,
    date: fmtDate(p.sessionDate),
    pitchType: p.pitchType,
    pitchCall: p.pitchCall,
    playResult: p.playResult,
    isSwing: p.isSwing,
    isMiss: p.isMiss,
    detail: [
      p.velocity !== null ? `${p.velocity.toFixed(1)} mph` : null,
      p.spinRate !== null ? `${p.spinRate.toFixed(0)} rpm` : null,
      p.batterSide ? `vs ${p.batterSide}HH` : null,
      p.exitVelocity !== null ? `Exit velo ${p.exitVelocity.toFixed(1)} mph` : null,
    ]
      .filter(Boolean)
      .join(" · "),
  }));

  return (
    <>
      <div className="card card-section">
        <h2>Pitching Game Log</h2>

        <div className="table-wrap" style={{ marginBottom: 16 }}>
          <table className="stats-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Opponent</th>
                <th>IP</th>
                <th>H</th>
                <th>R</th>
                <th>ER</th>
                <th>BB</th>
                <th>K</th>
                <th>HR</th>
                <th>ERA</th>
                <th>WHIP</th>
              </tr>
            </thead>
            <tbody>
              <tr className="totals-row">
                <td colSpan={2}>Season to date</td>
                <td>{fmtIP(totals.outs)}</td>
                <td>{totals.hits}</td>
                <td>{totals.runs}</td>
                <td>{totals.earnedRuns}</td>
                <td>{totals.walks}</td>
                <td>{totals.strikeouts}</td>
                <td>{totals.homeRunsAllowed}</td>
                <td>{fmt(seasonRates.era, 2)}</td>
                <td>{fmt(seasonRates.whip, 2)}</td>
              </tr>
              {pitchingGameEntries.map((e) => (
                <tr key={e.id}>
                  <td>{fmtDate(e.gameDate)}</td>
                  <td>{e.opponentLabel}</td>
                  <td>{fmtIP(e.outsRecorded)}</td>
                  <td>{e.hits}</td>
                  <td>{e.runs}</td>
                  <td>{e.earnedRuns}</td>
                  <td>{e.walks}</td>
                  <td>{e.strikeouts}</td>
                  <td>{e.homeRunsAllowed}</td>
                  <td>{fmt(e.era, 2)}</td>
                  <td>{fmt(e.whip, 2)}</td>
                </tr>
              ))}
              {pitchingGameEntries.length === 0 && (
                <tr>
                  <td colSpan={11} className="empty-cell">
                    No entries yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {editable && (
          <details>
            <summary>Add outing</summary>
            <form action={addEntry} className="form-grid" style={{ maxWidth: 480, marginTop: 14 }}>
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

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                <label className="field">
                  IP (whole innings)
                  <input className="input" name="ipWhole" type="number" defaultValue={0} min={0} />
                </label>
                <label className="field">
                  + outs (0, 1, or 2)
                  <input className="input" name="ipPartial" type="number" defaultValue={0} min={0} max={2} />
                </label>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8 }}>
                {["pitches", "battersFaced", "hits", "runs", "earnedRuns", "walks", "strikeouts", "homeRunsAllowed", "hitBatters"].map(
                  (f) => (
                    <label className="field" key={f}>
                      {f}
                      <input className="input" name={f} type="number" defaultValue={0} />
                    </label>
                  )
                )}
              </div>

              <fieldset style={{ marginTop: 8, border: "none" }}>
                <legend style={{ marginBottom: 8 }}>
                  <span className="checkbox-field">
                    <input type="checkbox" name="ratesOverridden" /> Override auto-calculated ERA/WHIP
                  </span>
                </legend>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                  <label className="field">
                    ERA
                    <input className="input" name="era" type="number" step="0.01" />
                  </label>
                  <label className="field">
                    WHIP
                    <input className="input" name="whip" type="number" step="0.01" />
                  </label>
                </div>
                <p className="faint" style={{ fontSize: 12, marginTop: 6 }}>
                  Leave unchecked to auto-calculate ERA/WHIP from ER/BB/H/IP above.
                </p>
              </fieldset>

              <button type="submit" className="btn btn-primary" style={{ marginTop: 8, alignSelf: "start" }}>
                Save outing
              </button>
            </form>
          </details>
        )}
      </div>

      <div className="card card-section">
        <h2>Pitch Metrics (latest sessions)</h2>
        <div className="table-wrap">
          <SimpleTable
            rows={pitcherPitchTypes}
            columns={[
              ["sessionDate", "Date", (r) => fmtDate(r.sessionDate)],
              ["pitchType", "Pitch", (r) => r.pitchType],
              ["usagePct", "Usage %", (r) => fmt(r.usagePct)],
              ["velocityAvg", "Velo", (r) => fmt(r.velocityAvg, 1)],
              ["spinRateAvg", "Spin", (r) => fmt(r.spinRateAvg, 0)],
              ["inducedVertBreakAvg", "Ind. VB", (r) => fmt(r.inducedVertBreakAvg, 1)],
              ["horzBreakAvg", "H. Break", (r) => fmt(r.horzBreakAvg, 1)],
              ["releaseHeightAvg", "Rel Ht", (r) => fmt(r.releaseHeightAvg, 1)],
              ["extensionAvg", "Exten.", (r) => fmt(r.extensionAvg, 1)],
              ["vaaAvg", "VAA", (r) => fmt(r.vaaAvg, 1)],
              ["zonePct", "Zone %", (r) => fmt(r.zonePct)],
              ["whiffPct", "Whiff %", (r) => fmt(r.whiffPct)],
            ]}
          />
        </div>
      </div>

      <div className="card card-section">
        <h2>Pitching Heat Map</h2>
        <p className="muted" style={{ fontSize: 13, marginTop: -8, marginBottom: 14 }}>
          Pitches thrown, pitcher&apos;s-eye view. Hover or click a pitch for details. Most recent{" "}
          {pitcherPitchEvents.length} pitches.
        </p>
        {heatMapPoints.length > 0 ? (
          <HeatMap pitches={heatMapPoints} />
        ) : (
          <p className="muted">No pitch data uploaded yet.</p>
        )}
      </div>
    </>
  );
}
