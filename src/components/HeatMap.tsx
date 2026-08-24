"use client";

import { useMemo, useState } from "react";
import { totalBasesFor } from "@/lib/trackman";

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

type Metric = "avg" | "slg" | "whiff";

const METRIC_LABEL: Record<Metric, string> = { avg: "AVG", slg: "SLG", whiff: "Whiff %" };
// Baseball-realistic ceiling for each metric — the value that maps to the
// darkest color on the scale, not a literal cap on the number itself.
const METRIC_DOMAIN_MAX: Record<Metric, number> = { avg: 0.5, slg: 1.0, whiff: 0.6 };

const HIT_RESULTS = new Set(["Single", "Double", "Triple", "HomeRun"]);

const WIDTH = 280;
const HEIGHT = 340;
const PAD = 24;

// Same fixed zone used for chase/zone rate calculations in src/lib/trackman.ts
const ZONE_SIDE = 0.83;
const ZONE_BOTTOM = 1.5;
const ZONE_TOP = 3.5;

// A 5x5 grid: the middle 3x3 splits the actual strike zone into thirds (the
// standard 9-cell scouting grid), and the outer ring extends one zone-width/
// zone-height further out on every side to cover the take/chase shadow.
const COL_BOUNDS = [-ZONE_SIDE * 2, -ZONE_SIDE, -ZONE_SIDE / 3, ZONE_SIDE / 3, ZONE_SIDE, ZONE_SIDE * 2];
const ZONE_HEIGHT = ZONE_TOP - ZONE_BOTTOM;
const ROW_BOUNDS = [
  ZONE_BOTTOM - ZONE_HEIGHT,
  ZONE_BOTTOM,
  ZONE_BOTTOM + ZONE_HEIGHT / 3,
  ZONE_BOTTOM + (2 * ZONE_HEIGHT) / 3,
  ZONE_TOP,
  ZONE_TOP + ZONE_HEIGHT,
];

const X_DOMAIN: [number, number] = [COL_BOUNDS[0] - 0.3, COL_BOUNDS[5] + 0.3];
const Z_DOMAIN: [number, number] = [ROW_BOUNDS[0] - 0.3, ROW_BOUNDS[5] + 0.3];

function toX(plateX: number): number {
  const t = (plateX - X_DOMAIN[0]) / (X_DOMAIN[1] - X_DOMAIN[0]);
  return PAD + t * (WIDTH - 2 * PAD);
}

function toY(plateZ: number): number {
  const t = (plateZ - Z_DOMAIN[0]) / (Z_DOMAIN[1] - Z_DOMAIN[0]);
  return HEIGHT - PAD - t * (HEIGHT - 2 * PAD);
}

// Sequential single-hue ramp, light -> dark, on the app's own crimson steps
// (--crimson-tint / --crimson-light / --crimson / --crimson-dark).
const SCALE_LIGHT = { r: 0xfb, g: 0xec, b: 0xed };
const SCALE_DARK = { r: 0x7a, g: 0x15, b: 0x26 };
const NO_DATA_FILL = "#f1ecea"; // --border-soft

function lerpColor(t: number): string {
  const clamped = Math.max(0, Math.min(1, t));
  const r = Math.round(SCALE_LIGHT.r + (SCALE_DARK.r - SCALE_LIGHT.r) * clamped);
  const g = Math.round(SCALE_LIGHT.g + (SCALE_DARK.g - SCALE_LIGHT.g) * clamped);
  const b = Math.round(SCALE_LIGHT.b + (SCALE_DARK.b - SCALE_LIGHT.b) * clamped);
  return `rgb(${r}, ${g}, ${b})`;
}

interface CellStats {
  pitches: number;
  swings: number;
  whiffs: number;
  atBats: number;
  hits: number;
  totalBases: number;
  avg: number | null;
  slg: number | null;
  whiffPct: number | null;
}

function computeCellStats(points: HeatMapPoint[]): CellStats {
  const swings = points.filter((p) => p.isSwing);
  const whiffs = points.filter((p) => p.isMiss);
  // playResult is only ever set on a pitch that ended a plate appearance in
  // play, so this is exactly "batted-ball outcomes located in this cell" —
  // there's no reliable way to attribute a strikeout/walk to a single pitch
  // location from this data, so AVG/SLG here are "when contact happens in
  // this zone," not full plate-appearance rates.
  const outcomes = points.filter((p) => p.playResult !== null);
  const atBats = outcomes.filter((p) => p.playResult !== "Sacrifice");
  const hits = atBats.filter((p) => HIT_RESULTS.has(p.playResult!));
  const totalBases = atBats.reduce((sum, p) => sum + (totalBasesFor(p.playResult) ?? 0), 0);

  return {
    pitches: points.length,
    swings: swings.length,
    whiffs: whiffs.length,
    atBats: atBats.length,
    hits: hits.length,
    totalBases,
    avg: atBats.length > 0 ? hits.length / atBats.length : null,
    slg: atBats.length > 0 ? totalBases / atBats.length : null,
    whiffPct: swings.length > 0 ? whiffs.length / swings.length : null,
  };
}

function metricValue(stats: CellStats, metric: Metric): number | null {
  return metric === "avg" ? stats.avg : metric === "slg" ? stats.slg : stats.whiffPct;
}

function fmtMetric(value: number | null, metric: Metric): string {
  if (value === null) return "-";
  return metric === "whiff" ? `${Math.round(value * 100)}%` : value.toFixed(3).replace(/^0\./, ".");
}

export default function HeatMap({
  pitches,
  handLabels = { L: "vs LHP", R: "vs RHP" },
  perspective = "",
}: {
  pitches: HeatMapPoint[];
  /** Labels for the handedness filter chips — e.g. {L: "vs LHH", R: "vs RHH"} on a pitcher's page. */
  handLabels?: { L: string; R: string };
  /** Appended to metric labels, e.g. "against" on a pitcher's page ("AVG against"). */
  perspective?: string;
}) {
  const [activeCell, setActiveCell] = useState<string | null>(null);
  const [pitchTypeFilter, setPitchTypeFilter] = useState<string | null>(null);
  const [handFilter, setHandFilter] = useState<"L" | "R" | null>(null);
  const [metric, setMetric] = useState<Metric>("avg");

  const pitchTypes = useMemo(() => {
    const types = new Set(pitches.map((p) => p.pitchType).filter((t): t is string => !!t));
    return [...types].sort();
  }, [pitches]);

  const hasHandData = useMemo(() => pitches.some((p) => p.opponentHand !== null), [pitches]);

  const visible = pitches.filter(
    (p) => (!pitchTypeFilter || p.pitchType === pitchTypeFilter) && (!handFilter || p.opponentHand === handFilter)
  );

  const cells = useMemo(() => {
    const grid: { key: string; row: number; col: number; zone: number | null; stats: CellStats }[] = [];
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 5; col++) {
        const x0 = COL_BOUNDS[col];
        const x1 = COL_BOUNDS[col + 1];
        const z0 = ROW_BOUNDS[row];
        const z1 = ROW_BOUNDS[row + 1];
        const inCell = visible.filter((p) => {
          const x = Math.max(X_DOMAIN[0], Math.min(X_DOMAIN[1], p.plateX));
          const z = Math.max(Z_DOMAIN[0], Math.min(Z_DOMAIN[1], p.plateZ));
          return x >= x0 && x < x1 && z >= z0 && z < z1;
        });
        const isCore = row >= 1 && row <= 3 && col >= 1 && col <= 3;
        // Standard scouting numbering: 1-2-3 top row, 4-5-6 middle, 7-8-9
        // bottom row, read catcher's-eye (left to right as drawn).
        const zone = isCore ? (3 - row) * 3 + (col - 1) + 1 : null;
        grid.push({ key: `${row}-${col}`, row, col, zone, stats: computeCellStats(inCell) });
      }
    }
    return grid;
  }, [visible]);

  const active = cells.find((c) => c.key === activeCell) ?? null;
  const domainMax = METRIC_DOMAIN_MAX[metric];
  const metricLabel = perspective ? `${METRIC_LABEL[metric]} ${perspective}` : METRIC_LABEL[metric];

  const zoneX0 = toX(-ZONE_SIDE);
  const zoneX1 = toX(ZONE_SIDE);
  const zoneY0 = toY(ZONE_TOP);
  const zoneY1 = toY(ZONE_BOTTOM);

  return (
    <div style={{ display: "flex", gap: 16, flexWrap: "wrap", alignItems: "flex-start" }}>
      <div>
        <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 8 }}>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {(Object.keys(METRIC_LABEL) as Metric[]).map((m) => (
              <FilterChip
                key={m}
                label={perspective ? `${METRIC_LABEL[m]} ${perspective}` : METRIC_LABEL[m]}
                active={metric === m}
                onClick={() => setMetric(m)}
              />
            ))}
          </div>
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

        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          width={WIDTH}
          height={HEIGHT}
          style={{ background: "#fafafa", border: "1px solid #ddd", borderRadius: 4 }}
        >
          {cells.map((c) => {
            const x0 = toX(COL_BOUNDS[c.col]);
            const x1 = toX(COL_BOUNDS[c.col + 1]);
            const y0 = toY(ROW_BOUNDS[c.row + 1]);
            const y1 = toY(ROW_BOUNDS[c.row]);
            const value = metricValue(c.stats, metric);
            const hasData = value !== null;
            const t = hasData ? Math.min(1, value! / domainMax) : 0;
            const fill = hasData ? lerpColor(t) : NO_DATA_FILL;
            const textColor = hasData && t > 0.55 ? "#fff" : "#3a2a2c";
            const isActive = c.key === activeCell;

            return (
              <g
                key={c.key}
                style={{ cursor: "pointer" }}
                onMouseEnter={() => setActiveCell(c.key)}
                onClick={() => setActiveCell(c.key === activeCell ? null : c.key)}
              >
                <rect
                  x={x0 + 1}
                  y={y0 + 1}
                  width={x1 - x0 - 2}
                  height={y1 - y0 - 2}
                  fill={fill}
                  stroke={isActive ? "#111" : "#fafafa"}
                  strokeWidth={isActive ? 2 : 1}
                />
                {c.stats.pitches > 0 && (
                  <text
                    x={(x0 + x1) / 2}
                    y={(y0 + y1) / 2 + 4}
                    textAnchor="middle"
                    fontSize={hasData ? 11 : 9}
                    fill={hasData ? textColor : "#999"}
                    style={{ pointerEvents: "none", userSelect: "none" }}
                  >
                    {hasData ? fmtMetric(value, metric) : "n/a"}
                  </text>
                )}
              </g>
            );
          })}

          <rect
            x={zoneX0}
            y={zoneY0}
            width={zoneX1 - zoneX0}
            height={zoneY1 - zoneY0}
            fill="none"
            stroke="#333"
            strokeWidth={1.5}
          />
        </svg>

        <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11, marginTop: 8 }}>
          <span style={{ color: "#666" }}>Fewer {metricLabel.toLowerCase()}</span>
          <div
            style={{
              width: 90,
              height: 10,
              borderRadius: 3,
              background: `linear-gradient(to right, ${lerpColor(0)}, ${lerpColor(1)})`,
              border: "1px solid #ddd",
            }}
          />
          <span style={{ color: "#666" }}>More</span>
        </div>
      </div>

      <div style={{ minWidth: 200, fontSize: 13, border: "1px solid #ddd", borderRadius: 6, padding: 12 }}>
        {active ? (
          <div style={{ display: "grid", gap: 4 }}>
            <strong>{active.zone ? `Zone ${active.zone}` : "Shadow zone"}</strong>
            <span className="muted">{active.stats.pitches} pitches seen</span>
            <span>
              AVG{perspective ? ` ${perspective}` : ""}: {fmtMetric(active.stats.avg, "avg")}
              {active.stats.atBats > 0 ? ` (${active.stats.hits}-for-${active.stats.atBats})` : ""}
            </span>
            <span>
              SLG{perspective ? ` ${perspective}` : ""}: {fmtMetric(active.stats.slg, "slg")}
            </span>
            <span>
              Whiff %: {fmtMetric(active.stats.whiffPct, "whiff")}
              {active.stats.swings > 0 ? ` (${active.stats.whiffs}-for-${active.stats.swings} swings)` : ""}
            </span>
          </div>
        ) : (
          <p style={{ color: "#666", margin: 0 }}>Hover or click a zone to see its numbers.</p>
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
