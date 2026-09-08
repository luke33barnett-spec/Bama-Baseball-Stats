import { PitchingGameEntry, PitcherPitchTypeSession, PitcherPitchEvent } from "@/generated/prisma/client";
import { computePitchingRates, outsToInnings } from "@/lib/pitchingStats";
import { addPitchingGameEntry } from "@/app/admin/players/[id]/actions";
import { HeatMapPoint } from "@/components/HeatMap";
import { fmt, fmtDate, groupBy, normalizeHand, SimpleTable } from "@/components/profile/shared";
import { CollapsibleGroup } from "@/components/profile/CollapsibleGroup";
import { PitchingGameEntryForm } from "@/components/profile/PitchingGameEntryForm";
import { PitchingGameEntryRow } from "@/components/profile/PitchingGameEntryRow";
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
                <td>{fmt(seasonRates.kbbPct)}</td>
                <td>{fmt(seasonRates.zonePct)}</td>
                <td>{fmt(seasonRates.chasePct)}</td>
                <td>{fmt(seasonRates.whiffPct)}</td>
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

      <PitchingHeatMapSection pitches={heatMapPoints} />
    </>
  );
}
