import { Svg, Rect, Polygon, Polyline, View, Text } from "@react-pdf/renderer";
import { ReportPoint } from "@/lib/gameReports";
import { Marker, MARKER_R } from "@/lib/pdf/ZoneBox";
import { pitchCallShape, pitchTypeColor } from "@/lib/pdf/reportStyles";

/**
 * TrackMan-standard feet coordinates for the hitter report's unified
 * pitch-location box — pitches, the strike zone, home plate, and both
 * batter's boxes all live together in this one frame, matching a real
 * legacy Post Game Report page the hitting coach sent as the exact target
 * to replicate. This is a separate, self-contained coordinate system from
 * reportHeatMap.ts's pitcher-oriented "shadow halo" domain (ZoneBox, used
 * only by the pitcher report) — nothing here is shared with or affects it.
 */
const X_MIN = -1.85;
const X_MAX = 1.85;
const Y_MIN = 0.0;
const Y_MAX = 4.35;

/** height:width ratio implied by the frame above — every HitterZoneBox must be sized to this (height = width * HITTER_BOX_ASPECT); any other ratio skews the zone/plate/box shapes non-uniformly, since x and y use the same feet-to-point scale. */
export const HITTER_BOX_ASPECT = (Y_MAX - Y_MIN) / (X_MAX - X_MIN);

const FRAME_LINE = "#333333";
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

/**
 * The hitter report's pitch-location box — a full rebuild of the generic
 * ZoneBox (used by the pitcher report) to an exact spec measured off a
 * real legacy Post Game Report page: one unified coordinate frame (plain
 * solid outer border, no dashed "shadow halo" rectangle) holding the
 * strike zone, home plate, both batter's boxes, and every plotted pitch
 * together — never a separate strip tacked on below. Always size this at
 * HITTER_BOX_ASPECT (height = width * HITTER_BOX_ASPECT).
 */
export function HitterZoneBox({
  width,
  height,
  points,
  numbered = false,
}: {
  width: number;
  height: number;
  points?: ReportPoint[];
  numbered?: boolean;
}) {
  return (
    <View style={{ width, height, position: "relative" }}>
      <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        <Rect x={0} y={0} width={width} height={height} fill="#F7F7F7" stroke={FRAME_LINE} strokeWidth={1} />

        <ZoneRect zone={OUTER_ZONE} width={width} height={height} stroke={FRAME_LINE} strokeWidth={1.0} />
        <ZoneRect zone={INNER_ZONE} width={width} height={height} stroke={INNER_ZONE_LINE} strokeWidth={0.8} />

        <BatterBox side="L" width={width} height={height} />
        <BatterBox side="R" width={width} height={height} />
        <HomePlate width={width} height={height} />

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
