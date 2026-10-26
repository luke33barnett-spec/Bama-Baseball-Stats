/**
 * Static counterpart to the live site's HeatMap.tsx: the same gaussian
 * density-field math, sampled onto a coarser fixed grid (no canvas, no
 * DOM — this needs to run in a plain Node process at CSV-import time) and
 * returned as 0-1 box-relative cells, since each report's location boxes
 * render small. Only the "pitch density" metric — a report's "where did
 * this pitch type go" box, not an opponent-outcome rate like the live
 * version's AVG/SLG/whiff toggles.
 */

// Same fixed strike zone and "shadow" boundary as HeatMap.tsx / trackman.ts's
// chase/zone calculations — keep in sync if that ever changes.
const ZONE_SIDE = 0.83;
const ZONE_BOTTOM = 1.5;
const ZONE_TOP = 3.5;
const ZONE_HEIGHT = ZONE_TOP - ZONE_BOTTOM;
const SHADOW_X = ZONE_SIDE * 2;
const SHADOW_Z_LOW = ZONE_BOTTOM - ZONE_HEIGHT;
const SHADOW_Z_HIGH = ZONE_TOP + ZONE_HEIGHT;
const X_DOMAIN: [number, number] = [-SHADOW_X - 0.35, SHADOW_X + 0.35];
const Z_DOMAIN: [number, number] = [SHADOW_Z_LOW - 0.35, SHADOW_Z_HIGH + 0.35];

const SIGMA = 0.3; // feet — how far a single pitch's influence spreads
const CUTOFF = SIGMA * 3.2;

const COLOR_STOPS: [number, [number, number, number]][] = [
  [0.0, [35, 90, 200]],
  [0.25, [30, 170, 200]],
  [0.5, [60, 180, 90]],
  [0.72, [235, 205, 40]],
  [0.87, [235, 130, 30]],
  [1.0, [210, 40, 35]],
];

function turboColor(t: number): string {
  const clamped = Math.max(0, Math.min(1, t));
  for (let i = 0; i < COLOR_STOPS.length - 1; i++) {
    const [t0, c0] = COLOR_STOPS[i];
    const [t1, c1] = COLOR_STOPS[i + 1];
    if (clamped >= t0 && clamped <= t1) {
      const localT = t1 === t0 ? 0 : (clamped - t0) / (t1 - t0);
      const r = Math.round(c0[0] + (c1[0] - c0[0]) * localT);
      const g = Math.round(c0[1] + (c1[1] - c0[1]) * localT);
      const b = Math.round(c0[2] + (c1[2] - c0[2]) * localT);
      return `rgb(${r},${g},${b})`;
    }
  }
  const [r, g, b] = COLOR_STOPS[COLOR_STOPS.length - 1][1];
  return `rgb(${r},${g},${b})`;
}

function toXPct(x: number): number {
  return (x - X_DOMAIN[0]) / (X_DOMAIN[1] - X_DOMAIN[0]);
}
function toYPct(z: number): number {
  return 1 - (z - Z_DOMAIN[0]) / (Z_DOMAIN[1] - Z_DOMAIN[0]);
}

/** Maps a raw plate location (feet) to 0-1 box coordinates — same domain as computeLocationHeatMap, so dot-plot points (swings/whiffs/damage/PA sequence) line up in the same box. */
export function plateToPct(x: number, z: number): { xPct: number; yPct: number } {
  return { xPct: toXPct(x), yPct: toYPct(z) };
}

/**
 * The real height:width ratio of this box's own coordinate domain — a
 * ZoneBox rendered at any other aspect non-uniformly scales the zone/shadow
 * outline and every plotted pitch, which is what made every report's boxes
 * look "fat"/squashed (they were drawn close to square). Every report
 * should size its ZoneBoxes with this, not a separately-guessed constant.
 */
export const BOX_ASPECT = (Z_DOMAIN[1] - Z_DOMAIN[0]) / (X_DOMAIN[1] - X_DOMAIN[0]);

export interface HeatMapCell {
  xPct: number;
  yPct: number;
  wPct: number;
  hPct: number;
  color: string;
  opacity: number;
}

export interface BoxGeometry {
  xPct: number;
  yPct: number;
  wPct: number;
  hPct: number;
}

export interface HeatMapLayout {
  cells: HeatMapCell[];
  zoneRect: BoxGeometry;
  shadowRect: BoxGeometry;
}

/** The zone/shadow outline alone, fixed regardless of data — for a dot-only box (ZoneBox with no heatMap) that still needs to draw the same outline a heat-map box would. */
export const ZONE_OUTLINE: { zoneRect: BoxGeometry; shadowRect: BoxGeometry } = {
  zoneRect: {
    xPct: toXPct(-ZONE_SIDE),
    yPct: toYPct(ZONE_TOP),
    wPct: toXPct(ZONE_SIDE) - toXPct(-ZONE_SIDE),
    hPct: toYPct(ZONE_BOTTOM) - toYPct(ZONE_TOP),
  },
  shadowRect: {
    xPct: toXPct(-SHADOW_X),
    yPct: toYPct(SHADOW_Z_HIGH),
    wPct: toXPct(SHADOW_X) - toXPct(-SHADOW_X),
    hPct: toYPct(SHADOW_Z_LOW) - toYPct(SHADOW_Z_HIGH),
  },
};

const GRID_W = 20;
const GRID_H = 24;

export function computeLocationHeatMap(points: { x: number; z: number }[]): HeatMapLayout {
  const densities = new Array<number>(GRID_W * GRID_H);
  let maxDensity = 0;

  for (let gy = 0; gy < GRID_H; gy++) {
    for (let gx = 0; gx < GRID_W; gx++) {
      const xPctCenter = (gx + 0.5) / GRID_W;
      const yPctCenter = (gy + 0.5) / GRID_H;
      const x = X_DOMAIN[0] + xPctCenter * (X_DOMAIN[1] - X_DOMAIN[0]);
      const z = Z_DOMAIN[0] + (1 - yPctCenter) * (Z_DOMAIN[1] - Z_DOMAIN[0]);

      let density = 0;
      for (const p of points) {
        const dx = x - p.x;
        const dz = z - p.z;
        if (Math.abs(dx) > CUTOFF || Math.abs(dz) > CUTOFF) continue;
        const w = Math.exp(-(dx * dx + dz * dz) / (2 * SIGMA * SIGMA));
        if (w < 1e-4) continue;
        density += w;
      }
      densities[gy * GRID_W + gx] = density;
      if (density > maxDensity) maxDensity = density;
    }
  }

  const cells: HeatMapCell[] = [];
  for (let gy = 0; gy < GRID_H; gy++) {
    for (let gx = 0; gx < GRID_W; gx++) {
      const density = densities[gy * GRID_W + gx];
      const t = maxDensity > 0 ? density / maxDensity : 0;
      const alpha = maxDensity > 0 ? Math.max(0.08, Math.pow(t, 0.6)) : 0.08;
      cells.push({
        xPct: gx / GRID_W,
        yPct: gy / GRID_H,
        wPct: 1 / GRID_W,
        hPct: 1 / GRID_H,
        color: density > 1e-6 ? turboColor(t) : "#e4e4e4",
        opacity: alpha,
      });
    }
  }

  return { cells, ...ZONE_OUTLINE };
}
