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
const GRID_LINE = "#555555";

// Trackman's PlateLocSide/RelSide axis is positive toward third base,
// negative toward first base (catcher's-eye view, the same view this box
// draws) — confirmed directly against this team's real CSVs, not assumed:
// right-handed pitchers' RelSide averaged +1.38ft (n=441) and left-handers'
// averaged -2.02ft (n=49), and a RHP's release point is physically on the
// third-base side of that shared view. So increasing xFt moves *left* on
// the page, not right — toPxX is inverted relative to what you'd guess from
// the raw sign alone.
function toPxX(xFt: number, width: number): number {
  return ((X_MAX - xFt) / (X_MAX - X_MIN)) * width;
}
function toPxY(zFt: number, height: number): number {
  return (1 - (zFt - Y_MIN) / (Y_MAX - Y_MIN)) * height;
}
function pt(xFt: number, zFt: number, width: number, height: number): string {
  return `${toPxX(xFt, width)},${toPxY(zFt, height)}`;
}

/** Keeps a marker (and its number) fully inside the box even for a genuine outlier pitch, instead of letting it clip at the SVG's own edge and vanish while its absolutely-positioned number label survives outside the Svg. Rendering-only — never applied to any stat calculation. */
function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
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
  // min/max rather than assuming which edge maps to the smaller pixel value
  // — toPxX runs right-to-left (inverted), toPxY top-to-bottom, and a Rect's
  // width/height can't be negative.
  const xA = toPxX(zone.xRange[0], width);
  const xB = toPxX(zone.xRange[1], width);
  const yA = toPxY(zone.yRange[0], height);
  const yB = toPxY(zone.yRange[1], height);
  const x0 = Math.min(xA, xB);
  const y0 = Math.min(yA, yB);
  return <Rect x={x0} y={y0} width={Math.abs(xB - xA)} height={Math.abs(yB - yA)} fill="none" stroke={stroke} strokeWidth={strokeWidth} />;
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

/** 2 vertical + 2 horizontal dashed lines at the outer zone's own thirds, spanning its full width/height (one outer edge to the opposite one) — dividing the rulebook zone into a 3x3 grid, same as the reference page. */
function ZoneGrid({ width, height }: { width: number; height: number }) {
  const [xMin, xMax] = OUTER_ZONE.xRange;
  const [yMin, yMax] = OUTER_ZONE.yRange;
  const xThirds = [xMin + (xMax - xMin) / 3, xMin + ((xMax - xMin) * 2) / 3];
  const yThirds = [yMin + (yMax - yMin) / 3, yMin + ((yMax - yMin) * 2) / 3];
  const left = toPxX(xMax, width); // outer zone's left/right pixel edges (xMax maps left under the inverted axis)
  const right = toPxX(xMin, width);
  const top = toPxY(yMax, height);
  const bottom = toPxY(yMin, height);

  return (
    <>
      {xThirds.map((x) => (
        <Polyline key={`v${x}`} points={`${toPxX(x, width)},${top} ${toPxX(x, width)},${bottom}`} stroke={GRID_LINE} strokeWidth={0.6} strokeDasharray="3,2" />
      ))}
      {yThirds.map((y) => (
        <Polyline key={`h${y}`} points={`${left},${toPxY(y, height)} ${right},${toPxY(y, height)}`} stroke={GRID_LINE} strokeWidth={0.6} strokeDasharray="3,2" />
      ))}
    </>
  );
}

/** The strike zone, home plate, and both batter's boxes — drawn on top of a heat map (if any) so they stay crisp over the color underneath, and always in the same fixed spot regardless of what's plotted. */
function PitchEnvironment({ width, height }: { width: number; height: number }) {
  return (
    <>
      <ZoneRect zone={OUTER_ZONE} width={width} height={height} stroke={OUTER_ZONE_LINE} strokeWidth={1.1} />
      <ZoneGrid width={width} height={height} />
      <ZoneRect zone={INNER_ZONE} width={width} height={height} stroke={INNER_ZONE_LINE} strokeWidth={0.8} />
      <BatterBox side="L" width={width} height={height} />
      <BatterBox side="R" width={width} height={height} />
      <HomePlate width={width} height={height} />
    </>
  );
}

// Default marker radius, tuned against the hitter report's box sizes
// (roughly 95-150pt wide). The pitcher report's boxes run smaller — a
// fixed-point marker that looks right in a hitter box reads oversized in an
// ~86pt Whiffs & Damage box or a many-pitch-type location box — so
// PitcherReportDocument passes a smaller explicit `markerR`/`numberFontSize`
// instead of using this default; see PITCHER_MARKER_R there.
export const MARKER_R = 5.2; // ~2x the original 2.6 — closer to a baseball's real diameter relative to the zone width

// Every shape used a flat `baseR` (the circle's own radius) for its own
// bounding dimension, which isn't equal visual weight across shapes: a
// square filling that same box reads blockier than the circle it's next
// to, while a diamond or triangle inscribed in it covers noticeably less
// area and crowds the sequence number. These are per-shape multipliers on
// baseR, tuned (not derived from exact area-equality — a square and a
// diamond read "equally sized" next to a circle at slightly different
// areas than literal equality) against a real printed report. Circle stays
// the 1.0x baseline everything else is defined relative to.
const SQUARE_HALF_SIDE_FACTOR = 0.82; // half-side = 0.82*baseR -> full side = 1.64*baseR = 0.82 * the circle's diameter
const DIAMOND_FACTOR = 1.15;
const TRIANGLE_FACTOR = 1.18;

/**
 * Each shape's own effective radius for a given circle-equivalent baseR —
 * the single source of truth Marker, MarkerNumber, and clamping all read
 * from, so a shape's drawn size, its number's position, and how close it
 * can sit to the box edge always agree. The hitter report wants these
 * per-shape multipliers (a square and a diamond "read" the same size as a
 * circle next to them only at slightly different areas); the pitcher
 * report's Whiffs & Damage boxes are small enough that the same multipliers
 * just look like inconsistent sizing between e.g. a Whiff (square) and a
 * BIP (triangle) marker at the same baseR — `uniform` opts a caller out of
 * the per-shape scaling entirely, so every shape renders at a flat baseR.
 */
function shapeSize(shape: PitchCallShape, baseR: number, uniform = false): number {
  if (uniform) return baseR;
  switch (shape) {
    case "circle":
      return baseR;
    case "square":
      return baseR * SQUARE_HALF_SIDE_FACTOR;
    case "diamond":
      return baseR * DIAMOND_FACTOR;
    case "triangle":
    case "invertedTriangle":
      return baseR * TRIANGLE_FACTOR;
  }
}

/** One pitch marker — same shapes for both reports, since both use the same PitchCall legend. `baseR` defaults to MARKER_R; callers with smaller boxes (the pitcher report) pass a smaller one, and each shape scales off it via shapeSize. */
export function Marker({
  cx,
  cy,
  shape,
  color,
  baseR = MARKER_R,
  uniform = false,
}: {
  cx: number;
  cy: number;
  shape: PitchCallShape;
  color: string;
  baseR?: number;
  uniform?: boolean;
}) {
  const stroke = "#1a1a1a";
  const strokeWidth = 0.4;
  const r = shapeSize(shape, baseR, uniform);
  switch (shape) {
    case "circle":
      return <Circle cx={cx} cy={cy} r={r} fill={color} stroke={stroke} strokeWidth={strokeWidth} />;
    case "square":
      return <Rect x={cx - r} y={cy - r} width={r * 2} height={r * 2} fill={color} stroke={stroke} strokeWidth={strokeWidth} />;
    case "diamond":
      return (
        <Polygon
          points={`${cx},${cy - r} ${cx + r},${cy} ${cx},${cy + r} ${cx - r},${cy}`}
          fill={color}
          stroke={stroke}
          strokeWidth={strokeWidth}
        />
      );
    case "triangle":
      return (
        <Polygon points={`${cx},${cy - r} ${cx + r},${cy + r - 0.5} ${cx - r},${cy + r - 0.5}`} fill={color} stroke={stroke} strokeWidth={strokeWidth} />
      );
    case "invertedTriangle":
      return (
        <Polygon points={`${cx - r},${cy - r + 0.5} ${cx + r},${cy - r + 0.5} ${cx},${cy + r}`} fill={color} stroke={stroke} strokeWidth={strokeWidth} />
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
      const xPctCenter = (gx + 0.5) / GRID_W; // 0..1 left-to-right in RENDER space
      const yPctCenter = (gy + 0.5) / GRID_H; // 0..1 top-to-bottom in RENDER space
      // Inverse of toPxX/toPxY's own mapping, so a cell's sampled density
      // lines up with wherever that render position's actual feet
      // coordinate is — otherwise the heat map would stay mirrored relative
      // to the zone/plate/markers it's drawn under.
      const x = X_MAX - xPctCenter * (X_MAX - X_MIN);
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
/** A marker's clamped center — a real outlier pitch (e.g. a dirt-level pitch with a negative or near-zero height) still gets its full marker and number drawn fully inside the box, at its edge, rather than past the Svg's own bounds where the shape is clipped away and only the absolutely-positioned number survives floating outside it. Clamped using that specific shape's own size, now that shapes aren't all the same size. */
function clampedCenter(
  p: ReportPoint,
  width: number,
  height: number,
  baseR: number,
  shape: PitchCallShape,
  uniform = false
): { cx: number; cy: number } {
  const r = shapeSize(shape, baseR, uniform);
  return {
    cx: clamp(toPxX(p.x, width), r, width - r),
    cy: clamp(toPxY(p.z, height), r, height - r),
  };
}

// Ratio tuned against the hitter report's defaults (8pt numbers at a 5.2pt
// marker radius) — PitchLocationBox derives numberFontSize from whatever
// markerR a caller passes, so the two always stay proportional.
const NUMBER_FONT_RATIO = 8 / MARKER_R;

// Faux outline: react-pdf's plain (non-SVG) Text has no stroke property, so
// a dark copy of the number is drawn at several small offsets underneath a
// white copy on top — the same trick CSS used before text-stroke existed.
const NUMBER_OUTLINE_OFFSETS: [number, number][] = [
  [-0.6, -0.6],
  [0.6, -0.6],
  [-0.6, 0.6],
  [0.6, 0.6],
  [-0.6, 0],
  [0.6, 0],
  [0, -0.6],
  [0, 0.6],
];

/**
 * A triangle's vertices (see Marker) aren't symmetric around cy the way
 * every other shape's are, so centering text on cy pushes it toward the
 * pointed tip instead of the wide base. A triangle's centroid sits 1/3 of
 * the way from its base to its apex — averaging the three vertices' y
 * values (apex at cy-r, both base corners at ~cy+r for the upward
 * "Strike Call" triangle) works out to cy + (r-1)/3, i.e. shifted down
 * toward the base; the downward "BIP" triangle is the mirror image, shifted
 * up by the same amount. Every other shape centers on cy as before.
 */
function numberCenterY(cy: number, r: number, shape: PitchCallShape): number {
  const centroidShift = (r - 1) / 3;
  if (shape === "triangle") return cy + centroidShift;
  if (shape === "invertedTriangle") return cy - centroidShift;
  return cy;
}

function MarkerNumber({
  cx,
  cy,
  n,
  baseR,
  shape,
  fontSize,
  uniform = false,
}: {
  cx: number;
  cy: number;
  n: number;
  baseR: number;
  shape: PitchCallShape;
  fontSize: number;
  uniform?: boolean;
}) {
  const r = shapeSize(shape, baseR, uniform);
  const left = cx - r;
  const top = numberCenterY(cy, r, shape) - fontSize / 2 - 0.5;
  const base = { position: "absolute" as const, width: r * 2, fontSize, fontWeight: 700 as const, textAlign: "center" as const };
  return (
    <>
      {NUMBER_OUTLINE_OFFSETS.map(([dx, dy], i) => (
        <Text key={i} style={{ ...base, left: left + dx, top: top + dy, color: "#1a1a1a" }}>
          {n}
        </Text>
      ))}
      <Text style={{ ...base, left, top, color: "white" }}>{n}</Text>
    </>
  );
}

export function PitchLocationBox({
  width,
  height,
  heatMap,
  points,
  numbered = false,
  markerR = MARKER_R,
  uniformMarkerSize = false,
}: {
  width: number;
  height: number;
  heatMap?: PitchDensityCell[];
  points?: ReportPoint[];
  numbered?: boolean;
  /** Override the default marker radius — smaller for the pitcher report's generally-smaller boxes. Sequence-number font size scales with it automatically. */
  markerR?: number;
  /** Skip the per-shape "equal visual area" multipliers and draw every shape at a flat markerR — the hitter report's small boxes want those multipliers (requested there explicitly), but on the pitcher report's Whiffs & Damage boxes they just read as inconsistent sizing between e.g. a square Whiff and a triangular BIP at the same markerR. */
  uniformMarkerSize?: boolean;
}) {
  const numberFontSize = markerR * NUMBER_FONT_RATIO;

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
          points.map((p, i) => {
            const shape = pitchCallShape(p.pitchCall);
            const { cx, cy } = clampedCenter(p, width, height, markerR, shape, uniformMarkerSize);
            return (
              <Marker key={i} cx={cx} cy={cy} shape={shape} color={pitchTypeColor(p.pitchType)} baseR={markerR} uniform={uniformMarkerSize} />
            );
          })}
      </Svg>

      {numbered &&
        points &&
        points.map((p, i) => {
          const shape = pitchCallShape(p.pitchCall);
          const { cx, cy } = clampedCenter(p, width, height, markerR, shape, uniformMarkerSize);
          return (
            <MarkerNumber
              key={i}
              cx={cx}
              cy={cy}
              n={i + 1}
              baseR={markerR}
              shape={shape}
              fontSize={numberFontSize}
              uniform={uniformMarkerSize}
            />
          );
        })}
    </View>
  );
}
