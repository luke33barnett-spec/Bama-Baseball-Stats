"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { totalBasesFor } from "@/lib/trackman";

export interface HeatMapPoint {
  id: string;
  gameKey: string; // sessionDate.toISOString() — groups pitches into games for the game filter
  opponentLabel: string | null;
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

type Metric = "avg" | "slg" | "whiff" | "pitches";

const METRIC_LABEL: Record<Metric, string> = { avg: "AVG", slg: "SLG", whiff: "Whiff %", pitches: "Pitches" };
// Floor/ceiling for each rate metric's color scale — the values that map to
// the bottom (blue) and top (red) of the gradient, not a literal min/max on
// the number itself. Matches the .100/.300/.500 (AVG) and .200/.550/.900
// (SLG) scale used on the team's TruMedia heat maps. "pitches" has no fixed
// ceiling; it's normalized to this dataset's own busiest spot instead
// (computed at render time).
const METRIC_DOMAIN_MIN: Record<Exclude<Metric, "pitches">, number> = { avg: 0.1, slg: 0.2, whiff: 0 };
const METRIC_DOMAIN_MAX: Record<Exclude<Metric, "pitches">, number> = { avg: 0.5, slg: 0.9, whiff: 0.6 };

const HIT_RESULTS = new Set(["Single", "Double", "Triple", "HomeRun"]);

const WIDTH = 280;
const HEIGHT = 340;
const PAD = 24;

// Same fixed zone used for chase/zone rate calculations in src/lib/trackman.ts
const ZONE_SIDE = 0.83;
const ZONE_BOTTOM = 1.5;
const ZONE_TOP = 3.5;
const ZONE_HEIGHT = ZONE_TOP - ZONE_BOTTOM;

// The "shadow" boundary drawn as a dashed box — one zone-width/height
// further out on every side, matching a typical scouting-report heat map.
const SHADOW_X = ZONE_SIDE * 2;
const SHADOW_Z_LOW = ZONE_BOTTOM - ZONE_HEIGHT;
const SHADOW_Z_HIGH = ZONE_TOP + ZONE_HEIGHT;

const X_DOMAIN: [number, number] = [-SHADOW_X - 0.35, SHADOW_X + 0.35];
const Z_DOMAIN: [number, number] = [SHADOW_Z_LOW - 0.35, SHADOW_Z_HIGH + 0.35];

function toX(plateX: number): number {
  const t = (plateX - X_DOMAIN[0]) / (X_DOMAIN[1] - X_DOMAIN[0]);
  return PAD + t * (WIDTH - 2 * PAD);
}

function toY(plateZ: number): number {
  const t = (plateZ - Z_DOMAIN[0]) / (Z_DOMAIN[1] - Z_DOMAIN[0]);
  return HEIGHT - PAD - t * (HEIGHT - 2 * PAD);
}

function fromCanvasX(px: number): number {
  return X_DOMAIN[0] + (px / WIDTH) * (X_DOMAIN[1] - X_DOMAIN[0]);
}
function fromCanvasZ(py: number): number {
  return Z_DOMAIN[0] + ((HEIGHT - py) / HEIGHT) * (Z_DOMAIN[1] - Z_DOMAIN[0]);
}

// Internal raster resolution the field is computed at, then upscaled with
// smoothing — cheaper than evaluating the kernel at every display pixel,
// and the upscale blur is exactly the soft, continuous look we want.
const GRID_W = 46;
const GRID_H = 56;
const SIGMA = 0.3; // feet — how far a single pitch's influence spreads
const CUTOFF = SIGMA * 3.2; // ignore pitches farther than this (negligible weight)

// Blue -> cyan -> green -> yellow -> orange -> red, matching the
// scouting-report style heat maps this is modeled on (a continuous
// magnitude field over a 2D surface, not a categorical/identity encoding).
const COLOR_STOPS: [number, [number, number, number]][] = [
  [0.0, [35, 90, 200]],
  [0.25, [30, 170, 200]],
  [0.5, [60, 180, 90]],
  [0.72, [235, 205, 40]],
  [0.87, [235, 130, 30]],
  [1.0, [210, 40, 35]],
];

function turboColor(t: number): [number, number, number] {
  const clamped = Math.max(0, Math.min(1, t));
  for (let i = 0; i < COLOR_STOPS.length - 1; i++) {
    const [t0, c0] = COLOR_STOPS[i];
    const [t1, c1] = COLOR_STOPS[i + 1];
    if (clamped >= t0 && clamped <= t1) {
      const localT = t1 === t0 ? 0 : (clamped - t0) / (t1 - t0);
      return [
        Math.round(c0[0] + (c1[0] - c0[0]) * localT),
        Math.round(c0[1] + (c1[1] - c0[1]) * localT),
        Math.round(c0[2] + (c1[2] - c0[2]) * localT),
      ];
    }
  }
  return COLOR_STOPS[COLOR_STOPS.length - 1][1];
}

interface CellField {
  density: number; // gaussian-weighted pitch count nearby
  outcomeDenom: number; // weighted count of ball-in-play outcomes nearby (AVG/SLG denominator)
  hitsNum: number;
  totalBasesNum: number;
  swingDenom: number; // weighted swings nearby (whiff denominator)
  whiffNum: number;
}

function evaluateField(x: number, z: number, points: HeatMapPoint[]): CellField {
  let density = 0;
  let outcomeDenom = 0;
  let hitsNum = 0;
  let totalBasesNum = 0;
  let swingDenom = 0;
  let whiffNum = 0;

  for (const p of points) {
    const dx = x - p.plateX;
    const dz = z - p.plateZ;
    if (Math.abs(dx) > CUTOFF || Math.abs(dz) > CUTOFF) continue;
    const w = Math.exp(-(dx * dx + dz * dz) / (2 * SIGMA * SIGMA));
    if (w < 1e-4) continue;

    density += w;

    if (p.playResult !== null && p.playResult !== "Sacrifice") {
      outcomeDenom += w;
      if (HIT_RESULTS.has(p.playResult)) hitsNum += w;
      totalBasesNum += w * (totalBasesFor(p.playResult) ?? 0);
    }
    if (p.isSwing) {
      swingDenom += w;
      if (p.isMiss) whiffNum += w;
    }
  }

  return { density, outcomeDenom, hitsNum, totalBasesNum, swingDenom, whiffNum };
}

function fieldValue(field: CellField, metric: Metric): number | null {
  if (metric === "avg") return field.outcomeDenom > 1e-6 ? field.hitsNum / field.outcomeDenom : null;
  if (metric === "slg") return field.outcomeDenom > 1e-6 ? field.totalBasesNum / field.outcomeDenom : null;
  if (metric === "whiff") return field.swingDenom > 1e-6 ? field.whiffNum / field.swingDenom : null;
  return field.density;
}

function fmtMetric(value: number | null, metric: Metric): string {
  if (value === null) return "-";
  if (metric === "whiff") return `${Math.round(value * 100)}%`;
  if (metric === "pitches") return value.toFixed(1);
  return value.toFixed(3).replace(/^0\./, ".");
}

export default function HeatMap({
  pitches,
  handLabels = { L: "vs LHP", R: "vs RHP" },
  perspective = "",
  viewLabel,
}: {
  pitches: HeatMapPoint[];
  /** Labels for the handedness filter chips — e.g. {L: "vs LHH", R: "vs RHH"} on a pitcher's page. */
  handLabels?: { L: string; R: string };
  /** Appended to rate-metric labels, e.g. "against" on a pitcher's page ("AVG against"). */
  perspective?: string;
  /** Which way the chart is oriented, e.g. "Catcher's-eye view" — shown as a badge directly on the chart, not just in surrounding copy, so it travels with a screenshot. */
  viewLabel?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [pitchTypeFilter, setPitchTypeFilter] = useState<string | null>(null);
  const [handFilter, setHandFilter] = useState<"L" | "R" | null>(null);
  const [metric, setMetric] = useState<Metric>("avg");
  const [hover, setHover] = useState<{ x: number; z: number } | null>(null);

  const pitchTypes = useMemo(() => {
    const types = new Set(pitches.map((p) => p.pitchType).filter((t): t is string => !!t));
    return [...types].sort();
  }, [pitches]);

  const hasHandData = useMemo(() => pitches.some((p) => p.opponentHand !== null), [pitches]);

  const visible = useMemo(
    () => pitches.filter((p) => (!pitchTypeFilter || p.pitchType === pitchTypeFilter) && (!handFilter || p.opponentHand === handFilter)),
    [pitches, pitchTypeFilter, handFilter]
  );

  // The raw field, computed once per filter change and reused for both the
  // raster paint and (via re-evaluation at an exact point) hover/click.
  const grid = useMemo(() => {
    const cells: CellField[] = new Array(GRID_W * GRID_H);
    let maxDensity = 0;
    for (let gy = 0; gy < GRID_H; gy++) {
      for (let gx = 0; gx < GRID_W; gx++) {
        const px = ((gx + 0.5) / GRID_W) * WIDTH;
        const py = ((gy + 0.5) / GRID_H) * HEIGHT;
        const field = evaluateField(fromCanvasX(px), fromCanvasZ(py), visible);
        cells[gy * GRID_W + gx] = field;
        if (field.density > maxDensity) maxDensity = field.density;
      }
    }
    return { cells, maxDensity };
  }, [visible]);

  const domainMin = metric === "pitches" ? 0 : METRIC_DOMAIN_MIN[metric];
  const domainMax = metric === "pitches" ? Math.max(grid.maxDensity, 0.001) : METRIC_DOMAIN_MAX[metric];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const offscreen = document.createElement("canvas");
    offscreen.width = GRID_W;
    offscreen.height = GRID_H;
    const octx = offscreen.getContext("2d")!;
    const img = octx.createImageData(GRID_W, GRID_H);

    // Density gates both alpha (how much data backs this spot) and, for
    // rate metrics, whether a color is drawn at all — a spot with pitches
    // nearby but no outcome data yet (e.g. all takes) stays a neutral gray
    // rather than implying a rate that isn't there.
    for (let i = 0; i < grid.cells.length; i++) {
      const field = grid.cells[i];
      const value = fieldValue(field, metric);
      const alpha = Math.pow(Math.min(1, field.density / Math.max(grid.maxDensity, 0.001)), 0.6);
      let rgb: [number, number, number];
      if (value === null) {
        rgb = [200, 198, 196];
      } else {
        rgb = turboColor((value - domainMin) / (domainMax - domainMin));
      }
      const o = i * 4;
      img.data[o] = rgb[0];
      img.data[o + 1] = rgb[1];
      img.data[o + 2] = rgb[2];
      img.data[o + 3] = Math.round(alpha * 235);
    }
    octx.putImageData(img, 0, 0);

    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    ctx.fillStyle = "#fafafa";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(offscreen, 0, 0, GRID_W, GRID_H, 0, 0, WIDTH, HEIGHT);

    // Crisp overlays on top, unaffected by the smoothed raster underneath.
    const zx0 = toX(-ZONE_SIDE);
    const zx1 = toX(ZONE_SIDE);
    const zy0 = toY(ZONE_TOP);
    const zy1 = toY(ZONE_BOTTOM);
    ctx.strokeStyle = "#222";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([]);
    ctx.strokeRect(zx0, zy0, zx1 - zx0, zy1 - zy0);

    const sx0 = toX(-SHADOW_X);
    const sx1 = toX(SHADOW_X);
    const sy0 = toY(SHADOW_Z_HIGH);
    const sy1 = toY(SHADOW_Z_LOW);
    ctx.strokeStyle = "#222";
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 3]);
    ctx.strokeRect(sx0, sy0, sx1 - sx0, sy1 - sy0);
    ctx.setLineDash([]);
  }, [grid, metric, domainMin, domainMax]);

  const hoverField = hover ? evaluateField(hover.x, hover.z, visible) : null;
  const metricLabel = metric === "pitches" ? "Pitches" : perspective ? `${METRIC_LABEL[metric]} ${perspective}` : METRIC_LABEL[metric];

  function handleMove(e: React.MouseEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * WIDTH;
    const py = ((e.clientY - rect.top) / rect.height) * HEIGHT;
    setHover({ x: fromCanvasX(px), z: fromCanvasZ(py) });
  }

  const legendTicks: string[] =
    metric === "pitches"
      ? [domainMin, domainMax / 2, domainMax].map((v) => v.toFixed(1))
      : metric === "whiff"
        ? [domainMin, domainMax / 2, domainMax].map((v) => `${Math.round(v * 100)}%`)
        : [domainMin, (domainMin + domainMax) / 2, domainMax].map((v) => v.toFixed(3).replace(/^0\./, "."));

  return (
    <div style={{ display: "flex", gap: 16, flexWrap: "wrap", alignItems: "flex-start" }}>
      <div>
        <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 8 }}>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {(Object.keys(METRIC_LABEL) as Metric[]).map((m) => (
              <FilterChip
                key={m}
                label={m === "pitches" ? "Pitches" : perspective ? `${METRIC_LABEL[m]} ${perspective}` : METRIC_LABEL[m]}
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

        <div
          style={{
            border: "1px solid var(--border)",
            borderRadius: 6,
            padding: "6px 10px",
            marginBottom: 8,
            fontSize: 12,
            maxWidth: WIDTH,
          }}
        >
          <div style={{ fontWeight: 700, textAlign: "center", marginBottom: 4 }}>{metricLabel}</div>
          <div
            style={{
              height: 10,
              borderRadius: 3,
              background: `linear-gradient(to right, ${COLOR_STOPS.map(([, c]) => `rgb(${c[0]},${c[1]},${c[2]})`).join(", ")})`,
            }}
          />
          <div style={{ display: "flex", justifyContent: "space-between", color: "#666", marginTop: 2 }}>
            <span>{legendTicks[0]}</span>
            <span>{legendTicks[1]}</span>
            <span>{legendTicks[2]}</span>
          </div>
        </div>

        <div style={{ position: "relative", width: WIDTH }}>
          <canvas
            ref={canvasRef}
            width={WIDTH}
            height={HEIGHT}
            onMouseMove={handleMove}
            onMouseLeave={() => setHover(null)}
            style={{ border: "1px solid #ddd", borderRadius: 4, cursor: "crosshair", display: "block" }}
          />
          {viewLabel && (
            <div
              style={{
                position: "absolute",
                top: 6,
                left: 6,
                fontSize: 11,
                fontWeight: 700,
                color: "#111",
                background: "rgba(255,255,255,0.88)",
                border: "1px solid #ccc",
                borderRadius: 4,
                padding: "2px 6px",
                pointerEvents: "none",
              }}
            >
              {viewLabel}
            </div>
          )}
        </div>
      </div>

      <div style={{ minWidth: 210, fontSize: 13, border: "1px solid #ddd", borderRadius: 6, padding: 12 }}>
        {hoverField ? (
          <div style={{ display: "grid", gap: 4 }}>
            <strong>At this location</strong>
            <span>
              AVG{perspective ? ` ${perspective}` : ""}: {fmtMetric(fieldValue(hoverField, "avg"), "avg")}
            </span>
            <span>
              SLG{perspective ? ` ${perspective}` : ""}: {fmtMetric(fieldValue(hoverField, "slg"), "slg")}
            </span>
            <span>Whiff %: {fmtMetric(fieldValue(hoverField, "whiff"), "whiff")}</span>
            <span className="muted">~{hoverField.density.toFixed(1)} nearby pitches (weighted)</span>
          </div>
        ) : (
          <p style={{ color: "#666", margin: 0 }}>Hover the chart to see AVG/SLG/Whiff% at that spot.</p>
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
