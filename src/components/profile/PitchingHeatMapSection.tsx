"use client";

import { useMemo, useState } from "react";
import HeatMap, { HeatMapPoint } from "@/components/HeatMap";
import { GamePicker, GameOption } from "@/components/profile/GamePicker";

/** Heat map with a "which games" selector — all games, one, a random handful, or any hand-picked subset. */
export default function PitchingHeatMapSection({ pitches }: { pitches: HeatMapPoint[] }) {
  const games = useMemo<GameOption[]>(() => {
    const map = new Map<string, GameOption>();
    for (const p of pitches) {
      if (!map.has(p.gameKey)) {
        map.set(p.gameKey, { key: p.gameKey, label: `${p.date} - ${p.opponentLabel ?? "Unknown"}`, date: new Date(p.gameKey) });
      }
    }
    return [...map.values()].sort((a, b) => b.date.getTime() - a.date.getTime());
  }, [pitches]);

  const [selected, setSelected] = useState<Set<string> | null>(null);
  const isSelected = (key: string) => selected === null || selected.has(key);
  const filteredPitches = pitches.filter((p) => isSelected(p.gameKey));

  return (
    <div className="card card-section">
      <h2>Pitching Heat Map</h2>
      <p className="muted" style={{ fontSize: 13, marginTop: -8, marginBottom: 14 }}>
        Pitches thrown, pitcher&apos;s-eye view. Hover or click a zone for AVG/SLG/Whiff% allowed there.
      </p>
      <GamePicker games={games} selected={selected} onChange={setSelected} />
      {filteredPitches.length > 0 ? (
        <HeatMap
          pitches={filteredPitches}
          handLabels={{ L: "vs LHH", R: "vs RHH" }}
          perspective="against"
          viewLabel="Pitcher's-eye view"
        />
      ) : (
        <p className="muted">No pitch data for the selected games.</p>
      )}
    </div>
  );
}
