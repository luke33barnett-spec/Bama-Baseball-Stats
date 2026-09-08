"use client";

import { useMemo, useState } from "react";
import { PitcherGameStats } from "@/generated/prisma/client";
import { outsToInnings } from "@/lib/pitchingStats";
import HeatMap, { HeatMapPoint } from "@/components/HeatMap";
import { fmt, fmtDate } from "@/components/profile/shared";
import { GamePicker, GameOption } from "@/components/profile/GamePicker";

function round(n: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round(n * factor) / factor;
}

function fmtIP(outs: number): string {
  return outsToInnings(outs).toFixed(1);
}

/**
 * Trackman-derived per-game pitching stats (auto-computed from the CSV,
 * distinct from the hand-entered/PDF-derived Fall Stats above) plus the
 * heat map, sharing one "which games" selector.
 */
export default function PitchingTrackmanSection({
  gameStats,
  pitches,
}: {
  gameStats: PitcherGameStats[];
  pitches: HeatMapPoint[];
}) {
  const games = useMemo<GameOption[]>(() => {
    const map = new Map<string, GameOption>();
    for (const g of gameStats) {
      const key = g.sessionDate.toISOString();
      if (!map.has(key)) map.set(key, { key, label: `${fmtDate(g.sessionDate)} - ${g.opponentLabel}`, date: g.sessionDate });
    }
    for (const p of pitches) {
      if (!map.has(p.gameKey)) {
        map.set(p.gameKey, { key: p.gameKey, label: `${p.date} - ${p.opponentLabel ?? "Unknown"}`, date: new Date(p.gameKey) });
      }
    }
    return [...map.values()].sort((a, b) => b.date.getTime() - a.date.getTime());
  }, [gameStats, pitches]);

  const [selected, setSelected] = useState<Set<string> | null>(null);
  const isSelected = (key: string) => selected === null || selected.has(key);

  const filteredStats = gameStats.filter((g) => isSelected(g.sessionDate.toISOString()));
  const filteredPitches = pitches.filter((p) => isSelected(p.gameKey));

  const totals = filteredStats.reduce(
    (acc, g) => ({
      outsRecorded: acc.outsRecorded + g.outsRecorded,
      hits: acc.hits + g.hits,
      walks: acc.walks + g.walks,
      strikeouts: acc.strikeouts + g.strikeouts,
      hitBatters: acc.hitBatters + g.hitBatters,
      runs: acc.runs + g.runs,
    }),
    { outsRecorded: 0, hits: 0, walks: 0, strikeouts: 0, hitBatters: 0, runs: 0 }
  );
  const innings = totals.outsRecorded / 3;
  const era = innings > 0 ? round((totals.runs * 9) / innings) : null;
  const whip = innings > 0 ? round((totals.hits + totals.walks) / innings) : null;

  return (
    <>
      <div className="card card-section">
        <h2>Trackman Stats (auto-calculated)</h2>
        <p className="muted" style={{ fontSize: 13, marginTop: -8, marginBottom: 14 }}>
          Computed automatically from uploaded Trackman CSVs, separate from the hand-entered/PDF game log above.
          Runs are assumed earned — this data doesn't distinguish earned from unearned.
        </p>
        <GamePicker games={games} selected={selected} onChange={setSelected} />
        <div className="table-wrap">
          <table className="stats-table">
            <thead>
              <tr>
                <th>IP</th>
                <th>H</th>
                <th>BB</th>
                <th>SO</th>
                <th>HBP</th>
                <th>R</th>
                <th>ERA</th>
                <th>WHIP</th>
              </tr>
            </thead>
            <tbody>
              <tr className="totals-row">
                <td>{fmtIP(totals.outsRecorded)}</td>
                <td>{totals.hits}</td>
                <td>{totals.walks}</td>
                <td>{totals.strikeouts}</td>
                <td>{totals.hitBatters}</td>
                <td>{totals.runs}</td>
                <td>{fmt(era, 2)}</td>
                <td>{fmt(whip, 2)}</td>
              </tr>
              {filteredStats.length === 0 && (
                <tr>
                  <td colSpan={8} className="empty-cell">
                    No Trackman data for the selected games.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card card-section">
        <h2>Pitching Heat Map</h2>
        <p className="muted" style={{ fontSize: 13, marginTop: -8, marginBottom: 14 }}>
          Pitches thrown, pitcher&apos;s-eye view. Hover or click a zone for AVG/SLG/Whiff% allowed there. Scoped to
          the same games selected above.
        </p>
        {filteredPitches.length > 0 ? (
          <HeatMap pitches={filteredPitches} handLabels={{ L: "vs LHH", R: "vs RHH" }} perspective="against" />
        ) : (
          <p className="muted">No pitch data for the selected games.</p>
        )}
      </div>
    </>
  );
}
