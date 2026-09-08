"use client";

import { useState } from "react";

export interface GameOption {
  key: string;
  label: string;
  date: Date;
}

/** Shared "which games am I looking at" control — drives both the heat map and the auto-computed stat totals below it. */
export function GamePicker({
  games,
  selected,
  onChange,
}: {
  games: GameOption[];
  selected: Set<string> | null; // null = all games
  onChange: (next: Set<string> | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [randomCount, setRandomCount] = useState(4);

  if (games.length === 0) return null;

  const isAll = selected === null;
  const count = isAll ? games.length : selected.size;

  function toggle(key: string) {
    const base = selected ?? new Set(games.map((g) => g.key));
    const next = new Set(base);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    onChange(next.size === games.length ? null : next);
  }

  function selectRandom(n: number) {
    const shuffled = [...games].sort(() => Math.random() - 0.5);
    onChange(new Set(shuffled.slice(0, Math.max(1, Math.min(n, games.length))).map((g) => g.key)));
  }

  return (
    <div style={{ marginBottom: 12, maxWidth: 480 }}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="btn btn-sm"
        style={{ background: "white", color: "var(--crimson)", border: "1px solid var(--border)" }}
      >
        Games: {isAll ? `All (${count})` : `${count} selected`} {open ? "▴" : "▾"}
      </button>

      {open && (
        <div style={{ border: "1px solid var(--border)", borderRadius: "var(--radius)", padding: 12, marginTop: 6 }}>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
            <button onClick={() => onChange(null)} className="btn btn-sm" disabled={isAll}>
              All games
            </button>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
              <button onClick={() => selectRandom(randomCount)} className="btn btn-sm">
                Random
              </button>
              <input
                type="number"
                min={1}
                max={games.length}
                value={randomCount}
                onChange={(e) => setRandomCount(Number(e.target.value) || 1)}
                className="input"
                style={{ width: 52, padding: "4px 6px" }}
              />
            </span>
          </div>
          <div style={{ display: "grid", gap: 6, maxHeight: 260, overflowY: "auto" }}>
            {games.map((g) => (
              <label key={g.key} className="checkbox-field" style={{ fontSize: 13 }}>
                <input type="checkbox" checked={isAll || selected!.has(g.key)} onChange={() => toggle(g.key)} />
                {g.label}
              </label>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
