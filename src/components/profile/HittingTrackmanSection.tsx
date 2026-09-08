"use client";

import { useMemo, useState } from "react";
import { HitterGameStats } from "@/generated/prisma/client";
import HeatMap, { HeatMapPoint } from "@/components/HeatMap";
import { fmt, fmtDate } from "@/components/profile/shared";
import { GamePicker, GameOption } from "@/components/profile/GamePicker";

function round(n: number, digits = 3): number {
  const factor = 10 ** digits;
  return Math.round(n * factor) / factor;
}

/**
 * Trackman-derived per-game stats (auto-computed from the CSV, distinct
 * from the hand-entered Fall Stats above) plus the heat map, sharing one
 * "which games" selector — picking games here also scopes the heat map,
 * and vice versa, since both read from the same selection.
 */
export default function HittingTrackmanSection({
  gameStats,
  pitches,
}: {
  gameStats: HitterGameStats[];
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
      pa: acc.pa + g.pa,
      ab: acc.ab + g.ab,
      h: acc.h + g.h,
      doubles: acc.doubles + g.doubles,
      triples: acc.triples + g.triples,
      hr: acc.hr + g.hr,
      bb: acc.bb + g.bb,
      hbp: acc.hbp + g.hbp,
      so: acc.so + g.so,
      rbi: acc.rbi + g.rbi,
    }),
    { pa: 0, ab: 0, h: 0, doubles: 0, triples: 0, hr: 0, bb: 0, hbp: 0, so: 0, rbi: 0 }
  );
  const totalBases = totals.h - totals.doubles - totals.triples - totals.hr + totals.doubles * 2 + totals.triples * 3 + totals.hr * 4;
  const avg = totals.ab > 0 ? round(totals.h / totals.ab) : null;
  const obpDenom = totals.ab + totals.bb + totals.hbp;
  const obp = obpDenom > 0 ? round((totals.h + totals.bb + totals.hbp) / obpDenom) : null;
  const slg = totals.ab > 0 ? round(totalBases / totals.ab) : null;
  const ops = obp !== null && slg !== null ? round(obp + slg) : null;

  return (
    <>
      <div className="card card-section">
        <h2>Trackman Stats (auto-calculated)</h2>
        <p className="muted" style={{ fontSize: 13, marginTop: -8, marginBottom: 14 }}>
          Computed automatically from uploaded Trackman CSVs, separate from the hand-entered Fall Stats above. RBI is
          an approximation (runs scored on the batter's own plate appearance); runs scored isn't computed — this
          data doesn't track baserunners closely enough to know when this player crosses the plate.
        </p>
        <GamePicker games={games} selected={selected} onChange={setSelected} />
        <div className="table-wrap">
          <table className="stats-table">
            <thead>
              <tr>
                <th>PA</th>
                <th>AB</th>
                <th>H</th>
                <th>2B</th>
                <th>3B</th>
                <th>HR</th>
                <th>RBI</th>
                <th>BB</th>
                <th>HBP</th>
                <th>SO</th>
                <th>AVG</th>
                <th>OBP</th>
                <th>SLG</th>
                <th>OPS</th>
              </tr>
            </thead>
            <tbody>
              <tr className="totals-row">
                <td>{totals.pa}</td>
                <td>{totals.ab}</td>
                <td>{totals.h}</td>
                <td>{totals.doubles}</td>
                <td>{totals.triples}</td>
                <td>{totals.hr}</td>
                <td>{totals.rbi}</td>
                <td>{totals.bb}</td>
                <td>{totals.hbp}</td>
                <td>{totals.so}</td>
                <td>{fmt(avg)}</td>
                <td>{fmt(obp)}</td>
                <td>{fmt(slg)}</td>
                <td>{fmt(ops)}</td>
              </tr>
              {filteredStats.length === 0 && (
                <tr>
                  <td colSpan={14} className="empty-cell">
                    No Trackman data for the selected games.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card card-section">
        <h2>Hitting Heat Map</h2>
        <p className="muted" style={{ fontSize: 13, marginTop: -8, marginBottom: 14 }}>
          Pitches seen, catcher&apos;s-eye view. Hover or click a zone for AVG/SLG/Whiff% there. Scoped to the same
          games selected above.
        </p>
        {filteredPitches.length > 0 ? (
          <HeatMap pitches={filteredPitches} />
        ) : (
          <p className="muted">No pitch data for the selected games.</p>
        )}
      </div>
    </>
  );
}
