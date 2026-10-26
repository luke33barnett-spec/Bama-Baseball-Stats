import { Svg, Rect, Circle, Polygon, View, Text } from "@react-pdf/renderer";
import { ReportPoint } from "@/lib/gameReports";
import { HeatMapLayout, ZONE_OUTLINE, plateToPct } from "@/lib/reportHeatMap";
import { PitchCallShape, pitchCallShape, pitchTypeColor } from "@/lib/pdf/reportStyles";

export const MARKER_R = 2.6;

/** One pitch marker — shared with HitterZoneBox so both reports draw the same shapes for the same pitch calls. */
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

/**
 * One small strike-zone box — the shared building block behind every zone
 * chart in the pitcher report (per-pitch-type location, Whiffs & Damage).
 * Give it either `heatMap` (a density field from reportHeatMap.ts) or
 * `points` (plain dots, colored by pitch type and shaped by pitch call) —
 * not both. Sequence-number labels (for `numbered`) are plain
 * absolutely-positioned Text over the Svg, not SVG text — react-pdf's
 * in-SVG Text doesn't expose a font-size prop, and this reads identically
 * at these sizes.
 *
 * The hitter report uses its own HitterZoneBox instead (different zone
 * geometry, plus a home-plate/batter's-box diagram) — this component and
 * its reportHeatMap.ts domain are pitcher-report only.
 */
export function ZoneBox({
  width,
  height,
  heatMap,
  points,
  numbered = false,
}: {
  width: number;
  height: number;
  heatMap?: HeatMapLayout;
  points?: ReportPoint[];
  numbered?: boolean;
}) {
  return (
    <View style={{ width, height, position: "relative" }}>
      <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        <Rect x={0} y={0} width={width} height={height} fill="#fafafa" stroke="#ddd" strokeWidth={0.75} />

        {heatMap &&
          heatMap.cells.map((c, i) => (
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

        <ZoneOutlineRects outline={heatMap ?? ZONE_OUTLINE} width={width} height={height} />

        {points &&
          points.map((p, i) => {
            const { xPct, yPct } = plateToPct(p.x, p.z);
            return (
              <Marker key={i} cx={xPct * width} cy={yPct * height} shape={pitchCallShape(p.pitchCall)} color={pitchTypeColor(p.pitchType)} />
            );
          })}
      </Svg>

      {numbered &&
        points &&
        points.map((p, i) => {
          const { xPct, yPct } = plateToPct(p.x, p.z);
          return (
            <Text
              key={i}
              style={{
                position: "absolute",
                left: xPct * width + MARKER_R + 1,
                top: yPct * height - MARKER_R - 1,
                fontSize: 5.5,
                color: "#1a1a1a",
              }}
            >
              {i + 1}
            </Text>
          );
        })}
    </View>
  );
}

function ZoneOutlineRects({
  outline,
  width,
  height,
}: {
  outline: { zoneRect: { xPct: number; yPct: number; wPct: number; hPct: number }; shadowRect: { xPct: number; yPct: number; wPct: number; hPct: number } };
  width: number;
  height: number;
}) {
  return (
    <>
      <Rect
        x={outline.shadowRect.xPct * width}
        y={outline.shadowRect.yPct * height}
        width={outline.shadowRect.wPct * width}
        height={outline.shadowRect.hPct * height}
        fill="none"
        stroke="#222"
        strokeWidth={0.75}
        strokeDasharray="2.5,2"
      />
      <Rect
        x={outline.zoneRect.xPct * width}
        y={outline.zoneRect.yPct * height}
        width={outline.zoneRect.wPct * width}
        height={outline.zoneRect.hPct * height}
        fill="none"
        stroke="#222"
        strokeWidth={1}
      />
    </>
  );
}
