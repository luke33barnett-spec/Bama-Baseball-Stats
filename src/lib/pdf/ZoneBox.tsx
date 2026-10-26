import { Svg, Rect, Circle, Polygon, View, Text } from "@react-pdf/renderer";
import { ReportPoint } from "@/lib/gameReports";
import { HeatMapLayout, ZONE_OUTLINE, plateToPct } from "@/lib/reportHeatMap";
import { PitchCallShape, pitchCallShape, pitchTypeColor } from "@/lib/pdf/reportStyles";

const MARKER_R = 2.6;

// How much of the box's total height is given to the batter's-box/plate
// diagram below the zone, for hitter reports only — purely illustrative
// context for the hitting coach, drawn from a fixed schematic rather than
// from plateToPct/the pitch-location domain, so it never touches where a
// pitch marker or the zone outline itself gets plotted above it.
const PLATE_STRIP_FRACTION = 0.24;
const PLATE_COLOR = "#d6d1c8";
const DIAGRAM_LINE = "#9b9b9b";
const SILHOUETTE_COLOR = "#6b6b6b";

/**
 * Home plate + the two batter's boxes, viewed the same way every pitch
 * location box already is — a catcher's-eye look back out at the pitcher.
 * In that view the third-base side is on the viewer's left and the
 * first-base side is on the right (the batter faces the same way the
 * viewer does), and a right-handed batter always stands in the third-base
 * (left) box, a left-handed batter in the first-base (right) box — a fixed
 * rule, not something read off this session's data.
 */
function PlateDiagram({ width, height, battingSide }: { width: number; height: number; battingSide?: "L" | "R" | null }) {
  const cx = width / 2;
  const topPad = height * 0.1;
  const pointY = height - height * 0.08;
  const phw = width * 0.16;
  const cornerY = topPad + (pointY - topPad) * 0.55;

  const boxW = width * 0.22;
  const boxGap = width * 0.025;
  const leftBoxX = cx - phw - boxGap - boxW;
  const rightBoxX = cx + phw + boxGap;

  const standsLeft = battingSide !== "L";
  const silhouetteCx = (standsLeft ? leftBoxX : rightBoxX) + boxW / 2;

  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <Rect x={leftBoxX} y={topPad} width={boxW} height={pointY - topPad} fill="none" stroke={DIAGRAM_LINE} strokeWidth={0.6} strokeDasharray="2,1.5" />
      <Rect x={rightBoxX} y={topPad} width={boxW} height={pointY - topPad} fill="none" stroke={DIAGRAM_LINE} strokeWidth={0.6} strokeDasharray="2,1.5" />

      <Polygon
        points={`${cx - phw},${topPad} ${cx + phw},${topPad} ${cx + phw},${cornerY} ${cx},${pointY} ${cx - phw},${cornerY}`}
        fill={PLATE_COLOR}
        stroke="#4a4a4a"
        strokeWidth={0.6}
      />

      <BatterSilhouette cx={silhouetteCx} top={topPad + 1} bottom={pointY - 1} />
    </Svg>
  );
}

function BatterSilhouette({ cx, top, bottom }: { cx: number; top: number; bottom: number }) {
  const headR = Math.min((bottom - top) * 0.18, 3.2);
  const headCy = top + headR;
  const shoulderY = headCy + headR * 0.9;
  const bodyHalfW = headR * 1.1;
  return (
    <>
      <Polygon
        points={`${cx - bodyHalfW * 0.6},${bottom} ${cx - bodyHalfW},${shoulderY} ${cx + bodyHalfW},${shoulderY} ${cx + bodyHalfW * 0.6},${bottom}`}
        fill={SILHOUETTE_COLOR}
      />
      <Circle cx={cx} cy={headCy} r={headR} fill={SILHOUETTE_COLOR} />
    </>
  );
}

function Marker({ cx, cy, shape, color }: { cx: number; cy: number; shape: PitchCallShape; color: string }) {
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
 * chart in a report (hitter Swings/Whiffs, pitcher per-pitch-type location,
 * pitcher Whiffs/Damage, hitter per-PA sequence). Give it either `heatMap`
 * (a density field from reportHeatMap.ts) or `points` (plain dots, colored
 * by pitch type and shaped by pitch call) — not both. Sequence-number
 * labels (for `numbered`) are plain absolutely-positioned Text over the
 * Svg, not SVG text — react-pdf's in-SVG Text doesn't expose a font-size
 * prop, and this reads identically at these sizes.
 */
export function ZoneBox({
  width,
  height,
  heatMap,
  points,
  numbered = false,
  showPlate = false,
  battingSide = null,
}: {
  width: number;
  height: number;
  heatMap?: HeatMapLayout;
  points?: ReportPoint[];
  numbered?: boolean;
  /** Hitter reports only — draws a batter's-box/plate/silhouette diagram in a strip carved out of the bottom of this same box, never growing past the caller's own height. */
  showPlate?: boolean;
  battingSide?: "L" | "R" | null;
}) {
  const plateStripH = showPlate ? height * PLATE_STRIP_FRACTION : 0;
  const zoneH = height - plateStripH;

  return (
    <View style={{ width, height, position: "relative", flexDirection: "column" }}>
      <Svg width={width} height={zoneH} viewBox={`0 0 ${width} ${zoneH}`}>
        <Rect x={0} y={0} width={width} height={zoneH} fill="#fafafa" stroke="#ddd" strokeWidth={0.75} />

        {heatMap &&
          heatMap.cells.map((c, i) => (
            <Rect
              key={i}
              x={c.xPct * width}
              y={c.yPct * zoneH}
              width={c.wPct * width + 0.5}
              height={c.hPct * zoneH + 0.5}
              fill={c.color}
              opacity={c.opacity}
            />
          ))}

        <ZoneOutlineRects outline={heatMap ?? ZONE_OUTLINE} width={width} height={zoneH} />

        {points &&
          points.map((p, i) => {
            const { xPct, yPct } = plateToPct(p.x, p.z);
            return (
              <Marker key={i} cx={xPct * width} cy={yPct * zoneH} shape={pitchCallShape(p.pitchCall)} color={pitchTypeColor(p.pitchType)} />
            );
          })}
      </Svg>

      {showPlate && <PlateDiagram width={width} height={plateStripH} battingSide={battingSide} />}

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
                top: yPct * zoneH - MARKER_R - 1,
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
