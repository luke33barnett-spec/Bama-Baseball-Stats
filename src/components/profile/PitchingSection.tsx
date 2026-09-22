"use client";

import { PitchingGameEntry, PitcherPitchTypeSession, PitcherPitchEvent } from "@/generated/prisma/client";
import { computePitchingRates, outsToInnings } from "@/lib/pitchingStats";
import { addPitchingGameEntry } from "@/app/admin/players/[id]/actions";
import { HeatMapPoint } from "@/components/HeatMap";
import { fmt, fmtPct, fmtDate, groupBy, normalizeHand } from "@/components/profile/shared";
import { PitchingGameEntryForm } from "@/components/profile/PitchingGameEntryForm";
import { PitchingGameEntryRow } from "@/components/profile/PitchingGameEntryRow";
import { SessionAverageTable } from "@/components/profile/SessionAverageTable";
import PitchingHeatMapSection from "@/components/profile/PitchingHeatMapSection";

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
    gameKey: p.sessionDate.toISOString(),
    opponentLabel: p.opponentLabel,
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
                <td>{fmtPct(seasonRates.kbbPct)}</td>
                <td>{fmtPct(seasonRates.zonePct)}</td>
                <td>{fmtPct(seasonRates.chasePct)}</td>
                <td>{fmtPct(seasonRates.whiffPct)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        {pitchingGameEntries.length === 0 && <p className="muted">No entries yet.</p>}
        {pitchingGameEntries.map((entry) => (
          <PitchingGameEntryRow key={entry.id} playerId={playerId} entry={entry} editable={editable} />
        ))}

        {editable && (
          <details>
            <summary>Add outing</summary>
            <PitchingGameEntryForm action={addEntry} submitLabel="Save outing" />
          </details>
        )}
      </div>

      <div className="card card-section">
        <h2>Pitch Metrics (latest sessions)</h2>
        <SessionAverageTable
          groups={groupBy(pitcherPitchTypes, (r) => r.sessionDate.toISOString())}
          groupId={(g) => g[0].sessionDate.toISOString()}
          groupLabel={(g) => `${fmtDate(g[0].sessionDate)} - ${g[0].opponentLabel ?? "Unknown"}`}
          bucketKey={(r) => r.pitchType}
          bucketColumnLabel="Pitch"
          columns={[
            { key: "usagePct", label: "Usage %", value: (r) => r.usagePct, format: fmtPct },
            { key: "velocityAvg", label: "Velo", value: (r) => r.velocityAvg, format: (n) => fmt(n, 1) },
            { key: "spinRateAvg", label: "Spin", value: (r) => r.spinRateAvg, format: (n) => fmt(n, 0) },
            { key: "inducedVertBreakAvg", label: "Ind. VB", value: (r) => r.inducedVertBreakAvg, format: (n) => fmt(n, 1) },
            { key: "horzBreakAvg", label: "H. Break", value: (r) => r.horzBreakAvg, format: (n) => fmt(n, 1) },
            { key: "releaseHeightAvg", label: "Rel Ht", value: (r) => r.releaseHeightAvg, format: (n) => fmt(n, 1) },
            { key: "extensionAvg", label: "Exten.", value: (r) => r.extensionAvg, format: (n) => fmt(n, 1) },
            { key: "vaaAvg", label: "VAA", value: (r) => r.vaaAvg, format: (n) => fmt(n, 1) },
            { key: "zonePct", label: "Zone %", value: (r) => r.zonePct, format: fmtPct },
            { key: "whiffPct", label: "Whiff %", value: (r) => r.whiffPct, format: fmtPct },
          ]}
        />
      </div>

      <PitchingHeatMapSection pitches={heatMapPoints} />
    </>
  );
}
