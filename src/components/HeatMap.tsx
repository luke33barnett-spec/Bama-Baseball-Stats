"use client";

import { useMemo, useState } from "react";

export interface HeatMapPoint {
  id: string;
  plateX: number;
  plateZ: number;
  date: string; // pre-formatted display date
  pitchType: string | null;
  pitchCall: string | null;
  playResult: string | null;
  opponentHand: "L" | "R" | null; // hitting: pitcher's throwing hand; pitching: batter's side
  isSwing: boolean;
  isMiss: boolean;
  isBarrel?: boolean;
  detail?: string; // extra line, e.g. "92.1 mph · 2430 rpm" or "Exit velo 98.4 mph"
}

const WIDTH = 280;
const HEIGHT = 340;
const PAD = 24;

// Same fixed zone used for chase/zone rate calculations in src/lib/trackman.ts
const ZONE_SIDE = 0.83;
const ZONE_BOTTOM = 1.5;
const ZONE_TOP = 3.5;

const X_DOMAIN: [number, number] = [-2.5, 2.5];
const Z_DOMAIN: [number, number] = [0, 5];

function toX(plateX: number): number {
  const t = (plateX - X_DOMAIN[0]) / (X_DOMAIN[1] - X_DOMAIN[0]);
  return PAD + t * (WIDTH - 2 * PAD);
}

function toY(plateZ: number): number {
  const t = (plateZ - Z_DOMAIN[0]) / (Z_DOMAIN[1] - Z_DOMAIN[0]);
  return HEIGHT - PAD - t * (HEIGHT - 2 * PAD);
}

function dotColor(p: HeatMapPoint): string {
  if (!p.isSwing) return "#9ca3af"; // take
  if (p.isMiss) return "#dc2626"; // whiff
  if (p.isBarrel) return "#7c3aed"; // barrel contact
  return "#16a34a"; // contact
}

export default function HeatMap({
  pitches,
  handLabels = { L: "vs LHP", R: "vs RHP" },
}: {
  pitches: HeatMapPoint[];
  /** Labels for the handedness filter chips — e.g. {L: "vs LHH", R: "vs RHH"} on a pitcher's page. */
  handLabels?: { L: string; R: string };
}) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [pitchTypeFilter, setPitchTypeFilter] = useState<string | null>(null);
  const [handFilter, setHandFilter] = useState<"L" | "R" | null>(null);

  const pitchTypes = useMemo(() => {
    const types = new Set(pitches.map((p) => p.pitchType).filter((t): t is string => !!t));
    return [...types].sort();
  }, [pitches]);

  const hasHandData = useMemo(() => pitches.some((p) => p.opponentHand !== null), [pitches]);

  const visible = pitches.filter(
    (p) => (!pitchTypeFilter || p.pitchType === pitchTypeFilter) && (!handFilter || p.opponentHand === handFilter)
  );
  const active = pitches.find((p) => p.id === activeId) ?? null;

  const zoneX0 = toX(-ZONE_SIDE);
  const zoneX1 = toX(ZONE_SIDE);
  const zoneY0 = toY(ZONE_TOP);
  const zoneY1 = toY(ZONE_BOTTOM);

  return (
    <div style={{ display: "flex", gap: 16, flexWrap: "wrap", alignItems: "flex-start" }}>
      <div>
        {(pitchTypes.length > 1 || hasHandData) && (
          <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 8 }}>
            {pitchTypes.length > 1 && (
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <FilterChip label="All pitches" active={pitchTypeFilter === null} onClick={() => setPitchTypeFilter(null)} />
                {pitchTypes.map((t) => (
                  <FilterChip key={t} label={t} active={pitchTypeFilter === t} onClick={() => setPitchTypeFilter(t)} />
                ))}
              </div>
            )}
            {hasHandData && (
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <FilterChip label="Both hands" active={handFilter === null} onClick={() => setHandFilter(null)} />
                <FilterChip label={handLabels.L} active={handFilter === "L"} onClick={() => setHandFilter("L")} />
                <FilterChip label={handLabels.R} active={handFilter === "R"} onClick={() => setHandFilter("R")} />
              </div>
            )}
          </div>
        )}

        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          width={WIDTH}
          height={HEIGHT}
          style={{ background: "#fafafa", border: "1px solid #ddd", borderRadius: 4 }}
        >
          <rect
            x={zoneX0}
            y={zoneY0}
            width={zoneX1 - zoneX0}
            height={zoneY1 - zoneY0}
            fill="none"
            stroke="#333"
            strokeWidth={1.5}
          />
          {visible.map((p) => (
            <circle
              key={p.id}
              cx={toX(p.plateX)}
              cy={toY(p.plateZ)}
              r={p.id === activeId ? 6 : 4}
              fill={dotColor(p)}
              fillOpacity={p.id === activeId ? 1 : 0.75}
              stroke={p.id === activeId ? "#111" : "none"}
              strokeWidth={1.5}
              style={{ cursor: "pointer" }}
              onMouseEnter={() => setActiveId(p.id)}
              onClick={() => setActiveId(p.id === activeId ? null : p.id)}
            />
          ))}
        </svg>

        <div style={{ display: "flex", gap: 12, fontSize: 12, marginTop: 6, flexWrap: "wrap" }}>
          <Legend color="#9ca3af" label="Take" />
          <Legend color="#16a34a" label="Contact" />
          <Legend color="#7c3aed" label="Barrel" />
          <Legend color="#dc2626" label="Whiff" />
        </div>
      </div>

      <div style={{ minWidth: 180, fontSize: 13, border: "1px solid #ddd", borderRadius: 6, padding: 12 }}>
        {active ? (
          <div style={{ display: "grid", gap: 4 }}>
            <strong>{active.pitchType ?? "Pitch"}</strong>
            <span>{active.date}</span>
            <span>{active.pitchCall ?? "-"}</span>
            {active.playResult && <span>{active.playResult}</span>}
            {active.detail && <span style={{ color: "#666" }}>{active.detail}</span>}
          </div>
        ) : (
          <p style={{ color: "#666", margin: 0 }}>Hover or click a pitch to see details.</p>
        )}
      </div>
    </div>
  );
}

function FilterChip({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      style={{
        fontSize: 12,
        padding: "3px 8px",
        borderRadius: 12,
        border: "1px solid #ccc",
        background: active ? "#111" : "white",
        color: active ? "white" : "#111",
        cursor: "pointer",
      }}
    >
      {label}
    </button>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
      <span style={{ width: 8, height: 8, borderRadius: "50%", background: color, display: "inline-block" }} />
      {label}
    </span>
  );
}
