import { Svg, Rect, Circle, Polygon, Polyline, View, Text } from "@react-pdf/renderer";
import { ReportPoint } from "@/lib/gameReports";
import { PitchCallShape, pitchCallShape, pitchTypeColor } from "@/lib/pdf/reportStyles";

/**
 * TrackMan-standard feet coordinates for every pitch-location box in both
 * reports — pitches, the strike zone, home plate, and both batter's boxes
 * all live together in this one frame, matching a real legacy Post Game
 * Report page the coaching staff sent as the exact target to replicate.
 * One shared component, not a per-report copy — the pitcher report's
 * heat maps and dot plots and the hitter report's dot plots all draw
 * identical geometry for identical inputs.
 */
const X_MIN = -1.85;
const X_MAX = 1.85;
const Y_MIN = 0.0;
const Y_MAX = 4.35;

/** height:width ratio implied by the frame above — every PitchLocationBox must be sized to this (height = width * PITCH_BOX_ASPECT); any other ratio skews the zone/plate/box shapes non-uniformly, since x and y use the same feet-to-point scale. */
export const PITCH_BOX_ASPECT = (Y_MAX - Y_MIN) / (X_MAX - X_MIN);

const FRAME_LINE = "#333333";
const OUTER_ZONE_LINE = "#222222";
const INNER_ZONE_LINE = "#666666";
const PLATE_LINE = "#555555";
const BOX_LINE = "#666666";

function toPxX(xFt: number, width: number): number {
  return ((xFt - X_MIN) / (X_MAX - X_MIN)) * width;
}
function toPxY(zFt: number, height: number): number {
  return (1 - (zFt - Y_MIN) / (Y_MAX - Y_MIN)) * height;
}
function pt(xFt: number, zFt: number, width: number, height: number): string {
  return `${toPxX(xFt, width)},${toPxY(zFt, height)}`;
}

const OUTER_ZONE = { xRange: [-0.83, 0.83] as [number, number], yRange: [1.5, 3.5] as [number, number] };
const INNER_ZONE = { xRange: [-0.67, 0.67] as [number, number], yRange: [1.7, 3.3] as [number, number] };

// Foreshortened pentagon, point toward the catcher (down) — top-left,
// top-right, mid-right, bottom-point, mid-left.
const PLATE_VERTICES: [number, number][] = [
  [-0.71, 0.72],
  [0.71, 0.72],
  [0.71, 0.55],
  [0.0, 0.35],
  [-0.71, 0.55],
];

/** Each batter's box is an open 3-sided path (left/top/right) anchored at y=0, the frame's own bottom edge — not a closed rectangle, so it doesn't double up a line along the bottom border. */
function batterBoxPaths(side: "L" | "R"): { outer: [number, number][]; inner: [number, number][] } {
  const sign = side === "L" ? -1 : 1;
  return {
    outer: [
      [sign * 1.05, 0.0],
      [sign * 1.05, 0.78],
      [sign * 1.65, 0.78],
      [sign * 1.65, 0.0],
    ],
    inner: [
      [sign * 1.18, 0.0],
      [sign * 1.18, 0.65],
      [sign * 1.52, 0.65],
      [sign * 1.52, 0.0],
    ],
  };
}

function ZoneRect({
  zone,
  width,
  height,
  stroke,
  strokeWidth,
}: {
  zone: { xRange: [number, number]; yRange: [number, number] };
  width: number;
  height: number;
  stroke: string;
  strokeWidth: number;
}) {
  const x0 = toPxX(zone.xRange[0], width);
  const x1 = toPxX(zone.xRange[1], width);
  const y0 = toPxY(zone.yRange[1], height); // top edge — the higher feet value maps to the smaller svg y
  const y1 = toPxY(zone.yRange[0], height); // bottom edge
  return <Rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} fill="none" stroke={stroke} strokeWidth={strokeWidth} />;
}

function HomePlate({ width, height }: { width: number; height: number }) {
  const points = PLATE_VERTICES.map(([x, z]) => pt(x, z, width, height)).join(" ");
  return <Polygon points={points} fill="white" stroke={PLATE_LINE} strokeWidth={0.9} />;
}

function BatterBox({ side, width, height }: { side: "L" | "R"; width: number; height: number }) {
  const { outer, inner } = batterBoxPaths(side);
  return (
    <>
      <Polyline points={outer.map(([x, z]) => pt(x, z, width, height)).join(" ")} fill="none" stroke={BOX_LINE} strokeWidth={0.9} />
      <Polyline points={inner.map(([x, z]) => pt(x, z, width, height)).join(" ")} fill="none" stroke={BOX_LINE} strokeWidth={0.9} />
    </>
  );
}

/** The strike zone, home plate, and both batter's boxes — drawn on top of a heat map (if any) so they stay crisp over the color underneath, and always in the same fixed spot regardless of what's plotted. */
function PitchEnvironment({ width, height }: { width: number; height: number }) {
  return (
    <>
      <ZoneRect zone={OUTER_ZONE} width={width} height={height} stroke={OUTER_ZONE_LINE} strokeWidth={1.1} />
      <ZoneRect zone={INNER_ZONE} width={width} height={height} stroke={INNER_ZONE_LINE} strokeWidth={0.8} />
      <BatterBox side="L" width={width} height={height} />
      <BatterBox side="R" width={width} height={height} />
      <HomePlate width={width} height={height} />
    </>
  );
}

export const MARKER_R = 2.6;

/** One pitch marker — same shapes for both reports, since both use the same PitchCall legend. */
export function Marker({ cx, cy, shape, color }: { cx: number; cy: number; shape: PitchCallShape; color: string }) {
  const stroke = "#1a1a1a";
  const strokeWidth = 0.4;
  switch (shape) {
    case "circle":
      return <Circle cx={cx} cy={cy} r={MARKER_R} fill={color} stroke={stroke} strokeWidth={strokeWidth} />;
    case "square":
      return (
        <Rect x={cx - MARKER_R} y={cy - MARKER_R} width={MARKER_R * 2} height={MARKER_R * 2} fill={color} stroke={stroke} strokeWidth={strokeWidth} />
      );
    case "diamond":
      return (
        <Polygon
          points={`${cx},${cy - MARKER_R} ${cx + MARKER_R},${cy} ${cx},${cy + MARKER_R} ${cx - MARKER_R},${cy}`}
          fill={color}
          stroke={stroke}
          strokeWidth={strokeWidth}
        />
      );
    case "triangle":
      return (
        <Polygon
          points={`${cx},${cy - MARKER_R} ${cx + MARKER_R},${cy + MARKER_R - 0.5} ${cx - MARKER_R},${cy + MARKER_R - 0.5}`}
          fill={color}
          stroke={stroke}
          strokeWidth={strokeWidth}
        />
      );
    case "invertedTriangle":
      return (
        <Polygon
          points={`${cx - MARKER_R},${cy - MARKER_R + 0.5} ${cx + MARKER_R},${cy - MARKER_R + 0.5} ${cx},${cy + MARKER_R}`}
          fill={color}
          stroke={stroke}
          strokeWidth={strokeWidth}
        />
      );
  }
}

// ---------- Pitch density (heat map) ----------

const SIGMA = 0.3; // feet — how far a single pitch's influence spreads
const CUTOFF = SIGMA * 3.2;

// Fine enough that the grid reads as a smooth gradient rather than visible
// blocks at the small size these boxes actually print at — react-pdf's SVG
// has no raster interpolation filter to lean on, so density is sampled onto
// a finer grid instead of a coarser one, which gets the same practical
// result (no visible cell edges). Each cell is its own SVG rect, and a
// pitcher report can have a dozen of these boxes on one page, so this is a
// real PDF-size tradeoff, not just a quality knob — stay well short of
// resolution that's imperceptible at print size.
const GRID_W = 26;
const GRID_H = 31;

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

export interface PitchDensityCell {
  xPct: number;
  yPct: number;
  wPct: number;
  hPct: number;
  color: string;
  opacity: number;
}

/** A density field over the same fixed frame every PitchLocationBox uses, so a heat map and the zone/plate/batter-box lines drawn over it always line up. Near-zero cells are fully transparent rather than a flat gray wash, so the box's own background and batter's boxes stay clean where there's no data. */
export function computePitchDensity(points: { x: number; z: number }[]): PitchDensityCell[] {
  const densities = new Array<number>(GRID_W * GRID_H);
  let maxDensity = 0;

  for (let gy = 0; gy < GRID_H; gy++) {
    for (let gx = 0; gx < GRID_W; gx++) {
      const xPctCenter = (gx + 0.5) / GRID_W;
      const yPctCenter = (gy + 0.5) / GRID_H;
      const x = X_MIN + xPctCenter * (X_MAX - X_MIN);
      const z = Y_MIN + (1 - yPctCenter) * (Y_MAX - Y_MIN);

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

  const cells: PitchDensityCell[] = [];
  for (let gy = 0; gy < GRID_H; gy++) {
    for (let gx = 0; gx < GRID_W; gx++) {
      const density = densities[gy * GRID_W + gx];
      const t = maxDensity > 0 ? density / maxDensity : 0;
      const hasDensity = density > 1e-4;
      cells.push({
        xPct: gx / GRID_W,
        yPct: gy / GRID_H,
        wPct: 1 / GRID_W,
        hPct: 1 / GRID_H,
        color: hasDensity ? turboColor(t) : "transparent",
        opacity: hasDensity ? Math.max(0.12, Math.pow(t, 0.6)) : 0,
      });
    }
  }

  return cells;
}

/**
 * The shared pitch-location box behind every zone chart in both reports:
 * hitter Swings/Whiffs and per-PA sequence, pitcher Location-by-pitch-type
 * heat maps and Whiffs & Damage dot plots. One unified coordinate frame
 * (plain solid outer border, no dashed "shadow halo") holds the strike
 * zone, home plate, both batter's boxes, and whatever's plotted — a heat
 * map (`heatMap`) or plain dots (`points`), not both. Paint order matters
 * here: the heat map (if any) goes down first, then the zone/plate/box
 * lines on top of it so they stay crisp, then the pitch markers on top of
 * everything. Always size this at PITCH_BOX_ASPECT (height = width *
 * PITCH_BOX_ASPECT).
 */
export function PitchLocationBox({
  width,
  height,
  heatMap,
  points,
  numbered = false,
}: {
  width: number;
  height: number;
  heatMap?: PitchDensityCell[];
  points?: ReportPoint[];
  numbered?: boolean;
}) {
  return (
    <View style={{ width, height, position: "relative" }}>
      <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        <Rect x={0} y={0} width={width} height={height} fill="#F7F7F7" stroke={FRAME_LINE} strokeWidth={1} />

        {heatMap &&
          heatMap.map((c, i) => (
            <Rect
              key={i}
              x={c.xPct * width}
              y={c.yPct * height}
              width={c.wPct * width + 0.5}
              height={c.hPct * height + 0.5}
              fill={c.color}
              opacity={c.opacity}
            />
          ))}

        <PitchEnvironment width={width} height={height} />

        {points &&
          points.map((p, i) => (
            <Marker key={i} cx={toPxX(p.x, width)} cy={toPxY(p.z, height)} shape={pitchCallShape(p.pitchCall)} color={pitchTypeColor(p.pitchType)} />
          ))}
      </Svg>

      {numbered &&
        points &&
        points.map((p, i) => (
          <Text
            key={i}
            style={{
              position: "absolute",
              left: toPxX(p.x, width) - MARKER_R,
              top: toPxY(p.z, height) - 2.75,
              width: MARKER_R * 2,
              fontSize: 5.5,
              textAlign: "center",
              color: "#1a1a1a",
            }}
          >
            {i + 1}
          </Text>
        ))}
    </View>
  );
}
