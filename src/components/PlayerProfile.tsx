import { Player, FallStatEntry, HitterPitchRate, HitterExitData, HitterBatTracking, PitchEvent, MotorPreferencesProfile, MavenProfile } from "@/generated/prisma/client";
import { computeRates } from "@/lib/fallStats";
import { addFallStatEntry, saveMotorPreferences, saveMavenProfile } from "@/app/admin/players/[id]/actions";
import HeatMap from "@/components/HeatMap";

function fmt(n: number | null | undefined, digits = 3): string {
  if (n === null || n === undefined) return "-";
  return n.toFixed(digits);
}

function fmtDate(d: Date): string {
  return new Date(d).toLocaleDateString();
}

export default function PlayerProfile({
  player,
  fallStats,
  pitchRates,
  exitData,
  batTracking,
  pitchEvents,
  motorPreferences,
  mavenProfile,
  editable,
}: {
  player: Player;
  fallStats: FallStatEntry[];
  pitchRates: HitterPitchRate[];
  exitData: HitterExitData[];
  batTracking: HitterBatTracking[];
  pitchEvents: PitchEvent[];
  motorPreferences: MotorPreferencesProfile | null;
  mavenProfile: MavenProfile | null;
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
  const addEntry = addFallStatEntry.bind(null, player.id);
  const motorNotes = (motorPreferences?.data as { notes?: string } | undefined)?.notes ?? "";
  const mavenNotes = (mavenProfile?.data as { notes?: string } | undefined)?.notes ?? "";

  return (
    <div style={{ display: "grid", gap: 32 }}>
      <div>
        <h1>
          {player.jerseyNumber !== null ? `#${player.jerseyNumber} ` : ""}
          {player.firstName} {player.lastName}
        </h1>
        <p style={{ color: "#666" }}>
          {[player.classYear, player.position].filter(Boolean).join(" · ") || "—"}
        </p>
      </div>

      <section>
        <h2>Fall Stats</h2>

        <table style={{ borderCollapse: "collapse", width: "100%", marginBottom: 16, fontSize: 14 }}>
          <thead>
            <tr style={{ textAlign: "left", borderBottom: "1px solid #ccc" }}>
              <th style={{ padding: 6 }}>Date</th>
              <th style={{ padding: 6 }}>Scrimmage</th>
              <th style={{ padding: 6 }}>PA</th>
              <th style={{ padding: 6 }}>AB</th>
              <th style={{ padding: 6 }}>H</th>
              <th style={{ padding: 6 }}>HR</th>
              <th style={{ padding: 6 }}>RBI</th>
              <th style={{ padding: 6 }}>AVG</th>
              <th style={{ padding: 6 }}>OBP</th>
              <th style={{ padding: 6 }}>SLG</th>
              <th style={{ padding: 6 }}>OPS</th>
              <th style={{ padding: 6 }}>K%</th>
              <th style={{ padding: 6 }}>BB%</th>
            </tr>
          </thead>
          <tbody>
            <tr style={{ fontWeight: 700, borderBottom: "2px solid #999" }}>
              <td style={{ padding: 6 }} colSpan={2}>
                Season to date
              </td>
              <td style={{ padding: 6 }}>{totals.pa}</td>
              <td style={{ padding: 6 }}>{totals.ab}</td>
              <td style={{ padding: 6 }}>{totals.h}</td>
              <td style={{ padding: 6 }}>{totals.hr}</td>
              <td style={{ padding: 6 }}>{totals.rbi}</td>
              <td style={{ padding: 6 }}>{fmt(seasonRates.avg)}</td>
              <td style={{ padding: 6 }}>{fmt(seasonRates.obp)}</td>
              <td style={{ padding: 6 }}>{fmt(seasonRates.slg)}</td>
              <td style={{ padding: 6 }}>{fmt(seasonRates.ops)}</td>
              <td style={{ padding: 6 }}>{fmt(seasonRates.kPct)}</td>
              <td style={{ padding: 6 }}>{fmt(seasonRates.bbPct)}</td>
            </tr>
            {fallStats.map((e) => (
              <tr key={e.id} style={{ borderBottom: "1px solid #eee" }}>
                <td style={{ padding: 6 }}>{fmtDate(e.gameDate)}</td>
                <td style={{ padding: 6 }}>{e.scrimmageLabel}</td>
                <td style={{ padding: 6 }}>{e.pa}</td>
                <td style={{ padding: 6 }}>{e.ab}</td>
                <td style={{ padding: 6 }}>{e.h}</td>
                <td style={{ padding: 6 }}>{e.hr}</td>
                <td style={{ padding: 6 }}>{e.rbi}</td>
                <td style={{ padding: 6 }}>{fmt(e.avg)}</td>
                <td style={{ padding: 6 }}>{fmt(e.obp)}</td>
                <td style={{ padding: 6 }}>{fmt(e.slg)}</td>
                <td style={{ padding: 6 }}>{fmt(e.ops)}</td>
                <td style={{ padding: 6 }}>{fmt(e.kPct)}</td>
                <td style={{ padding: 6 }}>{fmt(e.bbPct)}</td>
              </tr>
            ))}
            {fallStats.length === 0 && (
              <tr>
                <td colSpan={13} style={{ padding: 6, color: "#666" }}>
                  No entries yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>

        {editable && (
          <details>
            <summary style={{ cursor: "pointer", fontWeight: 600 }}>Add scrimmage entry</summary>
            <form action={addEntry} style={{ display: "grid", gap: 8, maxWidth: 480, marginTop: 12 }}>
              <label>
                Scrimmage
                <input name="scrimmageLabel" required style={{ display: "block", width: "100%", padding: 6 }} />
              </label>
              <label>
                Date
                <input name="gameDate" type="date" required style={{ display: "block", width: "100%", padding: 6 }} />
              </label>
              <label>
                Entered by
                <input name="enteredBy" style={{ display: "block", width: "100%", padding: 6 }} />
              </label>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 8 }}>
                {["pa", "ab", "r", "h", "doubles", "triples", "hr", "rbi", "so", "sb", "cs", "po", "hbp", "sac", "bb"].map((f) => (
                  <label key={f}>
                    {f.toUpperCase()}
                    <input name={f} type="number" defaultValue={0} style={{ display: "block", width: "100%", padding: 4 }} />
                  </label>
                ))}
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr" }}>
                <label>
                  Ex
                  <input name="ex" type="number" style={{ display: "block", width: "100%", padding: 4 }} />
                </label>
                <label>
                  Ex Opp
                  <input name="exOpp" type="number" style={{ display: "block", width: "100%", padding: 4 }} />
                </label>
              </div>

              <fieldset style={{ marginTop: 8 }}>
                <legend>
                  <label>
                    <input type="checkbox" name="ratesOverridden" /> Override auto-calculated rate stats
                  </label>
                </legend>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
                  {["avg", "obp", "slg", "ops", "kPct", "bbPct"].map((f) => (
                    <label key={f}>
                      {f.toUpperCase()}
                      <input name={f} type="number" step="0.001" style={{ display: "block", width: "100%", padding: 4 }} />
                    </label>
                  ))}
                </div>
                <p style={{ fontSize: 12, color: "#666" }}>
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
                  <label key={f}>
                    {label}
                    <input name={f} type="number" step="0.001" style={{ display: "block", width: "100%", padding: 4 }} />
                  </label>
                ))}
              </div>

              <button type="submit" style={{ padding: 8, marginTop: 8 }}>
                Save entry
              </button>
            </form>
          </details>
        )}
      </section>

      <section>
        <h2>Pitch Rates (latest sessions)</h2>
        <SimpleTable
          rows={pitchRates}
          columns={[
            ["sessionDate", "Date", (r) => fmtDate(r.sessionDate)],
            ["swingPct", "Swing %", (r) => fmt(r.swingPct)],
            ["missPct", "Miss %", (r) => fmt(r.missPct)],
            ["contactPct", "Contact %", (r) => fmt(r.contactPct)],
            ["chasePct", "Chase %", (r) => fmt(r.chasePct)],
            ["inZoneWhiffPct", "In-Zone Whiff %", (r) => fmt(r.inZoneWhiffPct)],
          ]}
        />
      </section>

      <section>
        <h2>Exit Data (latest sessions)</h2>
        <SimpleTable
          rows={exitData}
          columns={[
            ["sessionDate", "Date", (r) => fmtDate(r.sessionDate)],
            ["exitVelocityAvg", "Avg EV", (r) => fmt(r.exitVelocityAvg, 1)],
            ["exitVelocity90th", "90th EV", (r) => fmt(r.exitVelocity90th, 1)],
            ["maxExitVelocity", "Max EV", (r) => fmt(r.maxExitVelocity, 1)],
            ["launchAngleAvg", "Avg LA", (r) => fmt(r.launchAngleAvg, 1)],
            ["hardHitPct", "Hard Hit %", (r) => fmt(r.hardHitPct)],
            ["barrelPct", "Barrel %", (r) => fmt(r.barrelPct)],
          ]}
        />
      </section>

      <section>
        <h2>Bat Tracking (latest sessions)</h2>
        <SimpleTable
          rows={batTracking}
          columns={[
            ["sessionDate", "Date", (r) => fmtDate(r.sessionDate)],
            ["batSpeed", "Bat Speed", (r) => fmt(r.batSpeed, 1)],
            ["batAttackAngle", "Attack Angle", (r) => fmt(r.batAttackAngle, 1)],
            ["batImpactAngle", "Impact Angle", (r) => fmt(r.batImpactAngle, 1)],
          ]}
        />
      </section>

      <section>
        <h2>Pitch Location Heat Map</h2>
        <p style={{ fontSize: 13, color: "#666", marginTop: -8 }}>
          Every tracked pitch from the catcher&apos;s view, most recent {pitchEvents.length} pitches.
        </p>
        {pitchEvents.length > 0 ? <HeatMap pitches={pitchEvents} /> : <p style={{ color: "#666" }}>No pitch data uploaded yet.</p>}
      </section>

      <section>
        <h2>Motor Preferences Profile</h2>
        {editable ? (
          <ProfileNotesForm action={saveMotorPreferences.bind(null, player.id)} initial={motorNotes} />
        ) : (
          <p style={{ whiteSpace: "pre-wrap" }}>{motorNotes || "Not entered yet."}</p>
        )}
      </section>

      <section>
        <h2>Maven Profile</h2>
        {editable ? (
          <ProfileNotesForm action={saveMavenProfile.bind(null, player.id)} initial={mavenNotes} />
        ) : (
          <p style={{ whiteSpace: "pre-wrap" }}>{mavenNotes || "Not entered yet."}</p>
        )}
      </section>
    </div>
  );
}

function SimpleTable<T extends { id: string }>({
  rows,
  columns,
}: {
  rows: T[];
  columns: [keyof T | string, string, (row: T) => string][];
}) {
  return (
    <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 14 }}>
      <thead>
        <tr style={{ textAlign: "left", borderBottom: "1px solid #ccc" }}>
          {columns.map(([key, label]) => (
            <th key={String(key)} style={{ padding: 6 }}>
              {label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.id} style={{ borderBottom: "1px solid #eee" }}>
            {columns.map(([key, , render]) => (
              <td key={String(key)} style={{ padding: 6 }}>
                {render(row)}
              </td>
            ))}
          </tr>
        ))}
        {rows.length === 0 && (
          <tr>
            <td colSpan={columns.length} style={{ padding: 6, color: "#666" }}>
              No data uploaded yet.
            </td>
          </tr>
        )}
      </tbody>
    </table>
  );
}

function ProfileNotesForm({ action, initial }: { action: (formData: FormData) => Promise<void>; initial: string }) {
  return (
    <form action={action} style={{ display: "grid", gap: 8, maxWidth: 480 }}>
      <textarea name="notes" defaultValue={initial} rows={4} style={{ padding: 8 }} />
      <button type="submit" style={{ padding: 8, width: 120 }}>
        Save
      </button>
    </form>
  );
}
