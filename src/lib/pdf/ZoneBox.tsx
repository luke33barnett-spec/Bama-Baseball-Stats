import { Svg, Rect, Circle, Polygon, View, Text } from "@react-pdf/renderer";
import { ReportPoint } from "@/lib/gameReports";
import { HeatMapLayout, ZONE_OUTLINE, plateToPct } from "@/lib/reportHeatMap";
import { PitchCallShape, pitchCallShape, pitchTypeColor } from "@/lib/pdf/reportStyles";

const MARKER_R = 2.6;

// Extra height a plate/batter's-box diagram adds *below* the zone, on
// hitter reports only — scaled to the box's own width (not to whatever
// height the zone itself needs), so the diagram always gets the same
// uncrowded proportions and the zone above it is never squeezed out of its
// own correct shape. Proportions (strip size, the gap above the diagram,
// box/plate sizing) are measured directly off a real legacy Post Game
// Report page the hitting coach confirmed as the target to match, not
// guessed — see PR discussion. Purely illustrative, drawn from a fixed
// schematic rather than from plateToPct/the pitch-location domain, so it
// never touches where a pitch marker or the zone outline itself plots.
export const PLATE_STRIP_RATIO = 0.42;
const DIAGRAM_LINE = "#3a3632";

/** Extra height (beyond the zone's own `height`) a ZoneBox with `showPlate` needs for a given `width` — callers fold this into their own row/page height budgets. */
export function plateStripHeight(width: number): number {
  return width * PLATE_STRIP_RATIO;
}

function PlateDiagram({ width, height }: { width: number; height: number }) {
  // `height` is the full strip (plateStripHeight) — roughly half of it is
  // left blank, matching the gap above the diagram in the reference page,
  // rather than butting the boxes right up against the zone above them.
  const boxH = height * 0.45;
  const boxY = height - boxH;
  const boxW = width * 0.18;
  // A small inset off the box's own left/right edges — without it, two
  // zone boxes sitting right next to each other in a row (a small gap
  // between them) make neighboring diagrams blend into one strip instead
  // of reading as separate, since each one's batter's box would otherwise
  // sit flush against the edge.
  const edgeMargin = width * 0.04;

  const plateH = boxH * 0.4;
  const phw = width * 0.18;

  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <Rect x={edgeMargin} y={boxY} width={boxW} height={boxH} fill="none" stroke={DIAGRAM_LINE} strokeWidth={0.75} />
      <Rect x={width - edgeMargin - boxW} y={boxY} width={boxW} height={boxH} fill="none" stroke={DIAGRAM_LINE} strokeWidth={0.75} />
      <Polygon
        points={`${width / 2 - phw},${boxY} ${width / 2 + phw},${boxY} ${width / 2},${boxY + plateH}`}
        fill="none"
        stroke={DIAGRAM_LINE}
        strokeWidth={0.75}
      />
    </Svg>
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
 * prop, and this reads identically at these sizes. `showPlate` draws a
 * batter's-box/plate diagram in extra height *added below* the given
 * `height` (see plateStripHeight) — the zone itself always renders at
 * exactly the shape the caller asked for, never squeezed to make room.
 * Hitter reports only; left off everywhere else.
 */
export function ZoneBox({
  width,
  height,
  heatMap,
  points,
  numbered = false,
  showPlate = false,
}: {
  width: number;
  height: number;
  heatMap?: HeatMapLayout;
  points?: ReportPoint[];
  numbered?: boolean;
  showPlate?: boolean;
}) {
  const plateStripH = showPlate ? plateStripHeight(width) : 0;

  return (
    <View style={{ width, height: height + plateStripH, position: "relative", flexDirection: "column" }}>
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

      {showPlate && <PlateDiagram width={width} height={plateStripH} />}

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
