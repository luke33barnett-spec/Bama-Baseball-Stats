import { FallStatEntry, HitterPitchRate, HitterExitData, HitterBatTracking, PitchEvent } from "@/generated/prisma/client";
import { computeRates } from "@/lib/fallStats";
import { addFallStatEntry } from "@/app/admin/players/[id]/actions";
import HeatMap, { HeatMapPoint } from "@/components/HeatMap";
import { fmt, fmtDate, groupBy, normalizeHand, SimpleTable } from "@/components/profile/shared";
import { CollapsibleGroup } from "@/components/profile/CollapsibleGroup";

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
        {groupBy(fallStats, (e) => e.id).map((g) => (
          <CollapsibleGroup key={g[0].id} label={`${fmtDate(g[0].gameDate)} - ${g[0].scrimmageLabel}`}>
            <SimpleTable
              rows={g}
              columns={[
                ["pa", "PA", (r) => String(r.pa)],
                ["ab", "AB", (r) => String(r.ab)],
                ["h", "H", (r) => String(r.h)],
                ["hr", "HR", (r) => String(r.hr)],
                ["rbi", "RBI", (r) => String(r.rbi)],
                ["avg", "AVG", (r) => fmt(r.avg)],
                ["obp", "OBP", (r) => fmt(r.obp)],
                ["slg", "SLG", (r) => fmt(r.slg)],
                ["ops", "OPS", (r) => fmt(r.ops)],
                ["kPct", "K%", (r) => fmt(r.kPct)],
                ["bbPct", "BB%", (r) => fmt(r.bbPct)],
              ]}
            />
          </CollapsibleGroup>
        ))}

        {editable && (
          <details>
            <summary>Add scrimmage entry</summary>
            <form action={addEntry} className="form-grid" style={{ maxWidth: 480, marginTop: 14 }}>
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

              <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 8 }}>
                {["pa", "ab", "r", "h", "doubles", "triples", "hr", "rbi", "so", "sb", "cs", "po", "hbp", "sac", "bb"].map((f) => (
                  <label className="field" key={f}>
                    {f.toUpperCase()}
                    <input className="input" name={f} type="number" defaultValue={0} />
                  </label>
                ))}
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                <label className="field">
                  Ex
                  <input className="input" name="ex" type="number" />
                </label>
                <label className="field">
                  Ex Opp
                  <input className="input" name="exOpp" type="number" />
                </label>
              </div>

              <fieldset style={{ marginTop: 8, border: "none" }}>
                <legend style={{ marginBottom: 8 }}>
                  <span className="checkbox-field">
                    <input type="checkbox" name="ratesOverridden" /> Override auto-calculated rate stats
                  </span>
                </legend>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
                  {["avg", "obp", "slg", "ops", "kPct", "bbPct"].map((f) => (
                    <label className="field" key={f}>
                      {f.toUpperCase()}
                      <input className="input" name={f} type="number" step="0.001" />
                    </label>
                  ))}
                </div>
                <p className="faint" style={{ fontSize: 12, marginTop: 6 }}>
                  Leave unchecked to auto-calculate AVG/OBP/SLG/OPS/K%/BB% from the counting stats above.
                </p>
              </fieldset>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8 }}>
                {[
                  ["pitchesOutOfZone", "Pitches OOZ"],
                  ["swingsOutOfZone", "Swings OOZ"],
                  ["chaseRate", "Chase Rate"],
                  ["heartPitches", "Heart Pitches"],
                  ["heartSwings", "Heart Swings"],
                  ["movedOnRate", "Moved-On Rate"],
                  ["overallZonePct", "Zone %"],
                  ["qualityAtBatPct", "Quality AB %"],
                ].map(([f, label]) => (
                  <label className="field" key={f}>
                    {label}
                    <input className="input" name={f} type="number" step="0.001" />
                  </label>
                ))}
              </div>

              <button type="submit" className="btn btn-primary" style={{ marginTop: 8, alignSelf: "start" }}>
                Save entry
              </button>
            </form>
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

      <div className="card card-section">
        <h2>Hitting Heat Map</h2>
        <p className="muted" style={{ fontSize: 13, marginTop: -8, marginBottom: 14 }}>
          Pitches seen, catcher&apos;s-eye view. Hover or click a zone for AVG/SLG/Whiff% there. Most recent{" "}
          {pitchEvents.length} pitches.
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
