"use client";

import { useMemo, useState } from "react";
import HeatMap, { HeatMapPoint } from "@/components/HeatMap";
import { GamePicker, GameOption } from "@/components/profile/GamePicker";

/** Heat map with a "which games" selector — all games, one, a random handful, or any hand-picked subset. */
export default function HittingHeatMapSection({ pitches }: { pitches: HeatMapPoint[] }) {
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
      <h2>Hitting Heat Map</h2>
      <p className="muted" style={{ fontSize: 13, marginTop: -8, marginBottom: 14 }}>
        Pitches seen, catcher&apos;s-eye view. Hover or click a zone for AVG/SLG/Whiff% there.
      </p>
      <GamePicker games={games} selected={selected} onChange={setSelected} />
      {filteredPitches.length > 0 ? (
        <HeatMap pitches={filteredPitches} viewLabel="Catcher's-eye view" />
      ) : (
        <p className="muted">No pitch data for the selected games.</p>
      )}
    </div>
  );
}
