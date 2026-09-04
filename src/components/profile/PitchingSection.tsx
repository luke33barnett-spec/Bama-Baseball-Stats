import { PitchingGameEntry, PitcherPitchTypeSession, PitcherPitchEvent } from "@/generated/prisma/client";
import { computePitchingRates, outsToInnings } from "@/lib/pitchingStats";
import { addPitchingGameEntry } from "@/app/admin/players/[id]/actions";
import HeatMap, { HeatMapPoint } from "@/components/HeatMap";
import { fmt, fmtDate, groupBy, normalizeHand, SimpleTable } from "@/components/profile/shared";
import { CollapsibleGroup } from "@/components/profile/CollapsibleGroup";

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
      doublesAllowed: acc.doublesAllowed + e.doublesAllowed,
      triplesAllowed: acc.triplesAllowed + e.triplesAllowed,
      runs: acc.runs + e.runs,
      earnedRuns: acc.earnedRuns + e.earnedRuns,
      walks: acc.walks + e.walks,
      strikeouts: acc.strikeouts + e.strikeouts,
      homeRunsAllowed: acc.homeRunsAllowed + e.homeRunsAllowed,
      hitBatters: acc.hitBatters + e.hitBatters,
      stolenBasesAllowed: acc.stolenBasesAllowed + e.stolenBasesAllowed,
      caughtStealing: acc.caughtStealing + e.caughtStealing,
      sacrificesAllowed: acc.sacrificesAllowed + e.sacrificesAllowed,
      battersFaced: acc.battersFaced + (e.battersFaced ?? 0),
      pitches: acc.pitches + (e.pitches ?? 0),
      pitchesInZone: acc.pitchesInZone + (e.pitchesInZone ?? 0),
      pitchesOutOfZone: acc.pitchesOutOfZone + (e.pitchesOutOfZone ?? 0),
      swings: acc.swings + (e.swings ?? 0),
      swingsOutOfZone: acc.swingsOutOfZone + (e.swingsOutOfZone ?? 0),
      whiffs: acc.whiffs + (e.whiffs ?? 0),
    }),
    {
      outs: 0,
      hits: 0,
      doublesAllowed: 0,
      triplesAllowed: 0,
      runs: 0,
      earnedRuns: 0,
      walks: 0,
      strikeouts: 0,
      homeRunsAllowed: 0,
      hitBatters: 0,
      stolenBasesAllowed: 0,
      caughtStealing: 0,
      sacrificesAllowed: 0,
      battersFaced: 0,
      pitches: 0,
      pitchesInZone: 0,
      pitchesOutOfZone: 0,
      swings: 0,
      swingsOutOfZone: 0,
      whiffs: 0,
    }
  );
  const seasonRates = computePitchingRates({
    outs: totals.outs,
    earnedRuns: totals.earnedRuns,
    walks: totals.walks,
    hits: totals.hits,
    strikeouts: totals.strikeouts,
    hitBatters: totals.hitBatters,
    sacrificesAllowed: totals.sacrificesAllowed,
    battersFaced: totals.battersFaced || null,
    pitches: totals.pitches || null,
    pitchesInZone: totals.pitchesInZone || null,
    pitchesOutOfZone: totals.pitchesOutOfZone || null,
    swings: totals.swings || null,
    swingsOutOfZone: totals.swingsOutOfZone || null,
    whiffs: totals.whiffs || null,
  });
  const addEntry = addPitchingGameEntry.bind(null, playerId);

  const heatMapPoints: HeatMapPoint[] = pitcherPitchEvents.map((p) => ({
    id: p.id,
    plateX: p.plateX,
    plateZ: p.plateZ,
    date: fmtDate(p.sessionDate),
    pitchType: p.pitchType,
    pitchCall: p.pitchCall,
    playResult: p.playResult,
    opponentHand: normalizeHand(p.batterSide),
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
        <h2>Fall Stats (Pitching Game Log)</h2>

        <div className="table-wrap" style={{ marginBottom: 16 }}>
          <table className="stats-table">
            <thead>
              <tr>
                <th colSpan={3}></th>
                <th>IP</th>
                <th>H</th>
                <th>2B</th>
                <th>3B</th>
                <th>HR</th>
                <th>R</th>
                <th>ER</th>
                <th>BB</th>
                <th>K</th>
                <th>HBP</th>
                <th>SB</th>
                <th>CS</th>
                <th>ERA</th>
                <th>WHIP</th>
                <th>BAA</th>
                <th>K-BB%</th>
                <th>Zone%</th>
                <th>Chase%</th>
                <th>Whiff%</th>
              </tr>
            </thead>
            <tbody>
              <tr className="totals-row">
                <td colSpan={3}>Season to date</td>
                <td>{fmtIP(totals.outs)}</td>
                <td>{totals.hits}</td>
                <td>{totals.doublesAllowed}</td>
                <td>{totals.triplesAllowed}</td>
                <td>{totals.homeRunsAllowed}</td>
                <td>{totals.runs}</td>
                <td>{totals.earnedRuns}</td>
                <td>{totals.walks}</td>
                <td>{totals.strikeouts}</td>
                <td>{totals.hitBatters}</td>
                <td>{totals.stolenBasesAllowed}</td>
                <td>{totals.caughtStealing}</td>
                <td>{fmt(seasonRates.era, 2)}</td>
                <td>{fmt(seasonRates.whip, 2)}</td>
                <td>{fmt(seasonRates.baa)}</td>
                <td>{fmt(seasonRates.kbbPct)}</td>
                <td>{fmt(seasonRates.zonePct)}</td>
                <td>{fmt(seasonRates.chasePct)}</td>
                <td>{fmt(seasonRates.whiffPct)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        {pitchingGameEntries.length === 0 && <p className="muted">No entries yet.</p>}
        {groupBy(pitchingGameEntries, (e) => e.id).map((g) => (
          <CollapsibleGroup key={g[0].id} label={`${fmtDate(g[0].gameDate)} - ${g[0].opponentLabel}`}>
            <SimpleTable
              rows={g}
              columns={[
                ["outsRecorded", "IP", (r) => fmtIP(r.outsRecorded)],
                ["hits", "H", (r) => String(r.hits)],
                ["doublesAllowed", "2B", (r) => String(r.doublesAllowed)],
                ["triplesAllowed", "3B", (r) => String(r.triplesAllowed)],
                ["homeRunsAllowed", "HR", (r) => String(r.homeRunsAllowed)],
                ["runs", "R", (r) => String(r.runs)],
                ["earnedRuns", "ER", (r) => String(r.earnedRuns)],
                ["walks", "BB", (r) => String(r.walks)],
                ["strikeouts", "K", (r) => String(r.strikeouts)],
                ["hitBatters", "HBP", (r) => String(r.hitBatters)],
                ["stolenBasesAllowed", "SB", (r) => String(r.stolenBasesAllowed)],
                ["caughtStealing", "CS", (r) => String(r.caughtStealing)],
                ["era", "ERA", (r) => fmt(r.era, 2)],
                ["whip", "WHIP", (r) => fmt(r.whip, 2)],
                ["baa", "BAA", (r) => fmt(r.baa)],
                ["kbbPct", "K-BB%", (r) => fmt(r.kbbPct)],
                ["zonePct", "Zone%", (r) => fmt(r.zonePct)],
                ["chasePct", "Chase%", (r) => fmt(r.chasePct)],
                ["whiffPct", "Whiff%", (r) => fmt(r.whiffPct)],
              ]}
            />
            {g[0].importBatchId && (
              <p style={{ marginTop: 8 }}>
                <a href={`/api/pdf-reports/${g[0].importBatchId}`} target="_blank" rel="noopener noreferrer">
                  View PDF
                </a>
              </p>
            )}
          </CollapsibleGroup>
        ))}

        {editable && (
          <details>
            <summary>Add outing</summary>
            <form action={addEntry} className="form-grid" style={{ maxWidth: 520, marginTop: 14 }}>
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

              <p className="faint" style={{ fontSize: 12, marginTop: 4, marginBottom: -4 }}>
                Box score
              </p>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8 }}>
                {[
                  "pitches",
                  "battersFaced",
                  "hits",
                  "doublesAllowed",
                  "triplesAllowed",
                  "homeRunsAllowed",
                  "runs",
                  "earnedRuns",
                  "walks",
                  "strikeouts",
                  "hitBatters",
                  "stolenBasesAllowed",
                  "caughtStealing",
                  "sacrificesAllowed",
                ].map((f) => (
                  <label className="field" key={f}>
                    {f}
                    <input className="input" name={f} type="number" defaultValue={0} />
                  </label>
                ))}
              </div>

              <p className="faint" style={{ fontSize: 12, marginTop: 4, marginBottom: -4 }}>
                Pitch counts (for K-BB% / Zone% / Chase% / Whiff%)
              </p>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8 }}>
                {[
                  ["balls", "Balls"],
                  ["strikesThrown", "Strikes"],
                  ["swings", "Swings"],
                  ["whiffs", "Whiffs"],
                  ["pitchesInZone", "Pitches In Zone"],
                  ["pitchesOutOfZone", "Pitches Out Of Zone"],
                  ["swingsOutOfZone", "Swings Out Of Zone"],
                ].map(([f, label]) => (
                  <label className="field" key={f}>
                    {label}
                    <input className="input" name={f} type="number" />
                  </label>
                ))}
              </div>

              <fieldset style={{ marginTop: 8, border: "none" }}>
                <legend style={{ marginBottom: 8 }}>
                  <span className="checkbox-field">
                    <input type="checkbox" name="ratesOverridden" /> Override auto-calculated rates
                  </span>
                </legend>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
                  {["era", "whip", "baa", "kbbPct", "zonePct", "chasePct", "whiffPct"].map((f) => (
                    <label className="field" key={f}>
                      {f}
                      <input className="input" name={f} type="number" step="0.001" />
                    </label>
                  ))}
                </div>
                <p className="faint" style={{ fontSize: 12, marginTop: 6 }}>
                  Leave unchecked to auto-calculate ERA/WHIP/BAA/K-BB%/Zone%/Chase%/Whiff% from the counts above.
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
        {pitcherPitchTypes.length === 0 && <p className="muted">No entries yet.</p>}
        {groupBy(pitcherPitchTypes, (r) => r.sessionDate.toISOString()).map((g) => (
          <CollapsibleGroup
            key={g[0].sessionDate.toISOString()}
            label={`${fmtDate(g[0].sessionDate)} - ${g[0].opponentLabel ?? "Unknown"}`}
          >
            <SimpleTable
              rows={g}
              columns={[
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
          </CollapsibleGroup>
        ))}
      </div>

      <div className="card card-section">
        <h2>Pitching Heat Map</h2>
        <p className="muted" style={{ fontSize: 13, marginTop: -8, marginBottom: 14 }}>
          Pitches thrown, pitcher&apos;s-eye view. Hover or click a zone for AVG/SLG/Whiff% allowed there. Most recent{" "}
          {pitcherPitchEvents.length} pitches.
        </p>
        {heatMapPoints.length > 0 ? (
          <HeatMap pitches={heatMapPoints} handLabels={{ L: "vs LHH", R: "vs RHH" }} perspective="against" />
        ) : (
          <p className="muted">No pitch data uploaded yet.</p>
        )}
      </div>
    </>
  );
}
