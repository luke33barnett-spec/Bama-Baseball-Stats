"use client";

import { FallStatEntry, HitterPitchRate, HitterExitData, HitterBatTracking, PitchEvent } from "@/generated/prisma/client";
import { computeRates, computeExPct, computePlateDisciplineRates } from "@/lib/fallStats";
import { addFallStatEntry } from "@/app/admin/players/[id]/actions";
import { HeatMapPoint } from "@/components/HeatMap";
import { fmt, fmtPct, fmtDate, groupBy, normalizeHand } from "@/components/profile/shared";
import { FallStatEntryForm } from "@/components/profile/FallStatEntryForm";
import { FallStatEntryRow } from "@/components/profile/FallStatEntryRow";
import { SessionAverageTable } from "@/components/profile/SessionAverageTable";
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
      cs: acc.cs + e.cs,
      po: acc.po + e.po,
      ex: acc.ex + e.ex,
      exOpp: acc.exOpp + e.exOpp,
    }),
    { pa: 0, ab: 0, h: 0, doubles: 0, triples: 0, hr: 0, bb: 0, hbp: 0, sac: 0, so: 0, r: 0, rbi: 0, sb: 0, cs: 0, po: 0, ex: 0, exOpp: 0 }
  );
  const seasonRates = computeRates(totals);
  const seasonExPct = computeExPct(totals.ex, totals.exOpp);

  const plateDisciplineTotals = fallStats.reduce(
    (acc, e) => ({
      pitchesOutOfZone: acc.pitchesOutOfZone + (e.pitchesOutOfZone ?? 0),
      swingsOutOfZone: acc.swingsOutOfZone + (e.swingsOutOfZone ?? 0),
      heartPitches: acc.heartPitches + (e.heartPitches ?? 0),
      heartSwings: acc.heartSwings + (e.heartSwings ?? 0),
      totalPitches: acc.totalPitches + (e.totalPitches ?? 0),
      poorDecisions: acc.poorDecisions + (e.poorDecisions ?? 0),
      qualityAbs: acc.qualityAbs + (e.qualityAbs ?? 0),
    }),
    { pitchesOutOfZone: 0, swingsOutOfZone: 0, heartPitches: 0, heartSwings: 0, totalPitches: 0, poorDecisions: 0, qualityAbs: 0 }
  );
  const seasonPlateDiscipline = computePlateDisciplineRates({ ...plateDisciplineTotals, pa: totals.pa });
  const addEntry = addFallStatEntry.bind(null, playerId);

  /**
   * A ball in play only counts toward Exit Data if Trackman actually captured
   * an exit velocity for it — some batted balls (usually a soft-hit ball the
   * radar/camera missed) come through with PlayResult set but ExitSpeed
   * blank, and get silently excluded rather than guessed. Surfaced here so
   * "no Exit Data this session" (or a lower session count than balls in
   * play) reads as a known Trackman gap, not a missing/broken upload.
   */
  const exitVeloGaps = (() => {
    const byDate = new Map<string, { total: number; missing: number; opponentLabel: string | null }>();
    for (const p of pitchEvents) {
      if (p.pitchCall !== "InPlay") continue;
      const key = p.sessionDate.toISOString();
      if (!byDate.has(key)) byDate.set(key, { total: 0, missing: 0, opponentLabel: p.opponentLabel });
      const entry = byDate.get(key)!;
      entry.total++;
      if (p.exitVelocity === null) entry.missing++;
    }
    const exitDataDates = new Set(exitData.map((e) => e.sessionDate.toISOString()));
    return [...byDate.entries()]
      .filter(([, stats]) => stats.missing > 0)
      .map(([date, stats]) => ({
        date,
        label: `${fmtDate(new Date(date))} - ${stats.opponentLabel ?? "Unknown"}`,
        missing: stats.missing,
        total: stats.total,
        hasExitDataRow: exitDataDates.has(date),
      }));
  })();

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
                <th>R</th>
                <th>H</th>
                <th>2B</th>
                <th>3B</th>
                <th>HR</th>
                <th>RBI</th>
                <th>BB</th>
                <th>SO</th>
                <th>SB</th>
                <th>CS</th>
                <th>PO</th>
                <th>HBP</th>
                <th>SAC</th>
                <th>EX</th>
                <th>EX OPP</th>
                <th>EX%</th>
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
                <td>{totals.r}</td>
                <td>{totals.h}</td>
                <td>{totals.doubles}</td>
                <td>{totals.triples}</td>
                <td>{totals.hr}</td>
                <td>{totals.rbi}</td>
                <td>{totals.bb}</td>
                <td>{totals.so}</td>
                <td>{totals.sb}</td>
                <td>{totals.cs}</td>
                <td>{totals.po}</td>
                <td>{totals.hbp}</td>
                <td>{totals.sac}</td>
                <td>{totals.ex}</td>
                <td>{totals.exOpp}</td>
                <td>{fmtPct(seasonExPct)}</td>
                <td>{fmt(seasonRates.avg)}</td>
                <td>{fmt(seasonRates.obp)}</td>
                <td>{fmt(seasonRates.slg)}</td>
                <td>{fmt(seasonRates.ops)}</td>
                <td>{fmtPct(seasonRates.kPct)}</td>
                <td>{fmtPct(seasonRates.bbPct)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <h3 style={{ marginTop: 4, marginBottom: 8 }}>Plate Discipline</h3>
        <div className="table-wrap" style={{ marginBottom: 16 }}>
          <table className="stats-table">
            <thead>
              <tr>
                <th colSpan={2}></th>
                <th>Pitches OOZ</th>
                <th>Swings OOZ</th>
                <th>Chase Rate</th>
                <th>Heart Pitches</th>
                <th>Heart Swings</th>
                <th>Moved On</th>
                <th>Total Pitches</th>
                <th>Poor Decisions</th>
                <th>Overall Zone</th>
                <th>PA</th>
                <th>QAB</th>
                <th>QAB%</th>
              </tr>
            </thead>
            <tbody>
              <tr className="totals-row">
                <td colSpan={2}>Season to date</td>
                <td>{plateDisciplineTotals.pitchesOutOfZone}</td>
                <td>{plateDisciplineTotals.swingsOutOfZone}</td>
                <td>{fmtPct(seasonPlateDiscipline.chaseRate)}</td>
                <td>{plateDisciplineTotals.heartPitches}</td>
                <td>{plateDisciplineTotals.heartSwings}</td>
                <td>{fmtPct(seasonPlateDiscipline.movedOnRate)}</td>
                <td>{plateDisciplineTotals.totalPitches}</td>
                <td>{plateDisciplineTotals.poorDecisions}</td>
                <td>{fmtPct(seasonPlateDiscipline.overallZonePct)}</td>
                <td>{totals.pa}</td>
                <td>{plateDisciplineTotals.qualityAbs}</td>
                <td>{fmtPct(seasonPlateDiscipline.qualityAtBatPct)}</td>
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
        <SessionAverageTable
          groups={groupBy(pitchRates, (r) => r.id)}
          groupId={(g) => g[0].id}
          groupLabel={(g) => `${fmtDate(g[0].sessionDate)} - ${g[0].opponentLabel ?? "Unknown"}`}
          columns={[
            { key: "swingPct", label: "Swing %", value: (r) => r.swingPct, format: fmtPct },
            { key: "missPct", label: "Miss %", value: (r) => r.missPct, format: fmtPct },
            { key: "contactPct", label: "Contact %", value: (r) => r.contactPct, format: fmtPct },
            { key: "chasePct", label: "Chase %", value: (r) => r.chasePct, format: fmtPct },
            { key: "inZoneWhiffPct", label: "In-Zone Whiff %", value: (r) => r.inZoneWhiffPct, format: fmtPct },
          ]}
        />
      </div>

      <div className="card card-section">
        <h2>Exit Data (latest sessions)</h2>
        {exitVeloGaps.length > 0 && (
          <div style={{ marginBottom: 12 }}>
            {exitVeloGaps.map((g) => (
              <p key={g.date} className="muted" style={{ fontSize: 13, margin: "2px 0" }}>
                Note: {g.label} — {g.missing} of {g.total} ball{g.total === 1 ? "" : "s"} in play had no exit velocity
                captured by Trackman
                {g.hasExitDataRow ? ", excluded from this session's average." : "; no Exit Data row for this session."}
              </p>
            ))}
          </div>
        )}
        <SessionAverageTable
          groups={groupBy(exitData, (r) => r.id)}
          groupId={(g) => g[0].id}
          groupLabel={(g) => `${fmtDate(g[0].sessionDate)} - ${g[0].opponentLabel ?? "Unknown"}`}
          columns={[
            { key: "exitVelocityAvg", label: "Avg EV", value: (r) => r.exitVelocityAvg, format: (n) => fmt(n, 1) },
            { key: "exitVelocity90th", label: "90th EV", value: (r) => r.exitVelocity90th, format: (n) => fmt(n, 1) },
            { key: "maxExitVelocity", label: "Max EV", value: (r) => r.maxExitVelocity, format: (n) => fmt(n, 1) },
            { key: "launchAngleAvg", label: "Avg LA", value: (r) => r.launchAngleAvg, format: (n) => fmt(n, 1) },
            { key: "hardHitPct", label: "Hard Hit %", value: (r) => r.hardHitPct, format: fmtPct },
            { key: "barrelPct", label: "Barrel %", value: (r) => r.barrelPct, format: fmtPct },
          ]}
        />
      </div>

      <div className="card card-section">
        <h2>Bat Tracking (latest sessions)</h2>
        <SessionAverageTable
          groups={groupBy(batTracking, (r) => r.id)}
          groupId={(g) => g[0].id}
          groupLabel={(g) => `${fmtDate(g[0].sessionDate)} - ${g[0].opponentLabel ?? "Unknown"}`}
          columns={[
            { key: "batSpeed", label: "Bat Speed", value: (r) => r.batSpeed, format: (n) => fmt(n, 1) },
            { key: "batAttackAngle", label: "Attack Angle", value: (r) => r.batAttackAngle, format: (n) => fmt(n, 1) },
            { key: "batImpactAngle", label: "Impact Angle", value: (r) => r.batImpactAngle, format: (n) => fmt(n, 1) },
          ]}
        />
      </div>

      <HittingHeatMapSection pitches={heatMapPoints} />
    </>
  );
}
