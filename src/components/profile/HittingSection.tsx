import { FallStatEntry, HitterPitchRate, HitterExitData, HitterBatTracking, PitchEvent } from "@/generated/prisma/client";
import { computeRates } from "@/lib/fallStats";
import { addFallStatEntry } from "@/app/admin/players/[id]/actions";
import { HeatMapPoint } from "@/components/HeatMap";
import { fmt, fmtDate, groupBy, normalizeHand, SimpleTable } from "@/components/profile/shared";
import { CollapsibleGroup } from "@/components/profile/CollapsibleGroup";
import { FallStatEntryForm } from "@/components/profile/FallStatEntryForm";
import { FallStatEntryRow } from "@/components/profile/FallStatEntryRow";
import HittingHeatMapSection from "@/components/profile/HittingHeatMapSection";

export default function HittingSection({
  playerId,
  fallStats,
  pitchRates,
  exitData,
  batTracking,
  pitchEvents,
  editable,
}: {
  playerId: string;
  fallStats: FallStatEntry[];
  pitchRates: HitterPitchRate[];
  exitData: HitterExitData[];
  batTracking: HitterBatTracking[];
  pitchEvents: PitchEvent[];
  editable: boolean;
}) {
  const totals = fallStats.reduce(
    (acc, e) => ({
      pa: acc.pa + e.pa,
      ab: acc.ab + e.ab,
      h: acc.h + e.h,
      doubles: acc.doubles + e.doubles,
      triples: acc.triples + e.triples,
      hr: acc.hr + e.hr,
      bb: acc.bb + e.bb,
      hbp: acc.hbp + e.hbp,
      sac: acc.sac + e.sac,
      so: acc.so + e.so,
      r: acc.r + e.r,
      rbi: acc.rbi + e.rbi,
      sb: acc.sb + e.sb,
    }),
    { pa: 0, ab: 0, h: 0, doubles: 0, triples: 0, hr: 0, bb: 0, hbp: 0, sac: 0, so: 0, r: 0, rbi: 0, sb: 0 }
  );
  const seasonRates = computeRates(totals);
  const addEntry = addFallStatEntry.bind(null, playerId);

  const heatMapPoints: HeatMapPoint[] = pitchEvents.map((p) => ({
    id: p.id,
    gameKey: p.sessionDate.toISOString(),
    opponentLabel: p.opponentLabel,
    plateX: p.plateX,
    plateZ: p.plateZ,
    date: fmtDate(p.sessionDate),
    pitchType: p.pitchType,
    pitchCall: p.pitchCall,
    playResult: p.playResult,
    opponentHand: normalizeHand(p.pitcherThrows),
    isSwing: p.isSwing,
    isMiss: p.isMiss,
    isBarrel: p.isBarrel,
    detail: p.exitVelocity !== null ? `Exit velo ${p.exitVelocity.toFixed(1)} mph` : undefined,
  }));

  return (
    <>
      <div className="card card-section">
        <h2>Fall Stats</h2>

        <div className="table-wrap" style={{ marginBottom: 16 }}>
          <table className="stats-table">
            <thead>
              <tr>
                <th colSpan={2}></th>
                <th>PA</th>
                <th>AB</th>
                <th>H</th>
                <th>HR</th>
                <th>RBI</th>
                <th>AVG</th>
                <th>OBP</th>
                <th>SLG</th>
                <th>OPS</th>
                <th>K%</th>
                <th>BB%</th>
              </tr>
            </thead>
            <tbody>
              <tr className="totals-row">
                <td colSpan={2}>Season to date</td>
                <td>{totals.pa}</td>
                <td>{totals.ab}</td>
                <td>{totals.h}</td>
                <td>{totals.hr}</td>
                <td>{totals.rbi}</td>
                <td>{fmt(seasonRates.avg)}</td>
                <td>{fmt(seasonRates.obp)}</td>
                <td>{fmt(seasonRates.slg)}</td>
                <td>{fmt(seasonRates.ops)}</td>
                <td>{fmt(seasonRates.kPct)}</td>
                <td>{fmt(seasonRates.bbPct)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        {fallStats.length === 0 && <p className="muted">No entries yet.</p>}
        {fallStats.map((entry) => (
          <FallStatEntryRow key={entry.id} playerId={playerId} entry={entry} editable={editable} />
        ))}

        {editable && (
          <details>
            <summary>Add scrimmage entry</summary>
            <FallStatEntryForm action={addEntry} submitLabel="Save entry" />
          </details>
        )}
      </div>

      <div className="card card-section">
        <h2>Pitch Rates (latest sessions)</h2>
        {pitchRates.length === 0 && <p className="muted">No entries yet.</p>}
        {groupBy(pitchRates, (r) => r.id).map((g) => (
          <CollapsibleGroup key={g[0].id} label={`${fmtDate(g[0].sessionDate)} - ${g[0].opponentLabel ?? "Unknown"}`}>
            <SimpleTable
              rows={g}
              columns={[
                ["swingPct", "Swing %", (r) => fmt(r.swingPct)],
                ["missPct", "Miss %", (r) => fmt(r.missPct)],
                ["contactPct", "Contact %", (r) => fmt(r.contactPct)],
                ["chasePct", "Chase %", (r) => fmt(r.chasePct)],
                ["inZoneWhiffPct", "In-Zone Whiff %", (r) => fmt(r.inZoneWhiffPct)],
              ]}
            />
          </CollapsibleGroup>
        ))}
      </div>

      <div className="card card-section">
        <h2>Exit Data (latest sessions)</h2>
        {exitData.length === 0 && <p className="muted">No entries yet.</p>}
        {groupBy(exitData, (r) => r.id).map((g) => (
          <CollapsibleGroup key={g[0].id} label={`${fmtDate(g[0].sessionDate)} - ${g[0].opponentLabel ?? "Unknown"}`}>
            <SimpleTable
              rows={g}
              columns={[
                ["exitVelocityAvg", "Avg EV", (r) => fmt(r.exitVelocityAvg, 1)],
                ["exitVelocity90th", "90th EV", (r) => fmt(r.exitVelocity90th, 1)],
                ["maxExitVelocity", "Max EV", (r) => fmt(r.maxExitVelocity, 1)],
                ["launchAngleAvg", "Avg LA", (r) => fmt(r.launchAngleAvg, 1)],
                ["hardHitPct", "Hard Hit %", (r) => fmt(r.hardHitPct)],
                ["barrelPct", "Barrel %", (r) => fmt(r.barrelPct)],
              ]}
            />
          </CollapsibleGroup>
        ))}
      </div>

      <div className="card card-section">
        <h2>Bat Tracking (latest sessions)</h2>
        {batTracking.length === 0 && <p className="muted">No entries yet.</p>}
        {groupBy(batTracking, (r) => r.id).map((g) => (
          <CollapsibleGroup key={g[0].id} label={`${fmtDate(g[0].sessionDate)} - ${g[0].opponentLabel ?? "Unknown"}`}>
            <SimpleTable
              rows={g}
              columns={[
                ["batSpeed", "Bat Speed", (r) => fmt(r.batSpeed, 1)],
                ["batAttackAngle", "Attack Angle", (r) => fmt(r.batAttackAngle, 1)],
                ["batImpactAngle", "Impact Angle", (r) => fmt(r.batImpactAngle, 1)],
              ]}
            />
          </CollapsibleGroup>
        ))}
      </div>

      <HittingHeatMapSection pitches={heatMapPoints} />
    </>
  );
}
