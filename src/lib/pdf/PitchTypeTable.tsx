import { View, Text } from "@react-pdf/renderer";
import { PitchTypeComparison, PitchTypeStatline } from "@/lib/gameReports";
import { CRIMSON_TINT, pitchTypeColor } from "@/lib/pdf/reportStyles";

// Solid, dark grid lines throughout — the pitching coach wanted this table
// easy to track across at a glance, more than the row-tint colors below
// mattered on their own. GRID_HEAVY marks the lines that matter most (the
// table's outer edge, and the break between one pitch type's block and the
// next); GRID_LINE is for everything inside a block (columns, and the
// Current/Season/Diff rows) — still clearly visible, just one step lighter
// than the block dividers so those still read as the primary structure.
const GRID_HEAVY = "#3a3632";
const GRID_LINE = "#8a8178";

/** Each of the three sub-rows gets its own fixed shade (grey/white/red), repeating every pitch-type block — not alternating per block — so a reader can tell Current from Season from Diff at a glance without reading the role label, the way the pre-web-app reports did. */
const ROW_COLORS: Record<SubRowKind, string> = {
  current: "#f1ecea",
  season: "#ffffff",
  diff: CRIMSON_TINT,
};

export interface TableSizing {
  labelCol: number;
  roleCol: number;
  metricCol: number;
  headerFontSize: number;
  dataFontSize: number;
  pitchLabelFontSize: number;
  roleLabelFontSize: number;
  headerPaddingV: number;
  dataPaddingV: number;
}

/** Today's original sizes — used as the floor a dynamic sizing never shrinks below, and as the fallback if no sizing is passed in. */
export const DEFAULT_TABLE_SIZING: TableSizing = {
  labelCol: 52,
  roleCol: 42,
  metricCol: 54,
  headerFontSize: 6.5,
  dataFontSize: 6.5,
  pitchLabelFontSize: 6.5,
  roleLabelFontSize: 6,
  headerPaddingV: 2,
  dataPaddingV: 2.5,
};

interface Metric {
  key: keyof PitchTypeStatline;
  label: string;
  digits: number;
  isPct?: boolean;
  isTilt?: boolean;
}

const METRICS: Metric[] = [
  { key: "velocityAvg", label: "Velo", digits: 1 },
  { key: "spinRateAvg", label: "Spin", digits: 0 },
  { key: "inducedVertBreakAvg", label: "Ind VB", digits: 1 },
  { key: "horzBreakAvg", label: "H Break", digits: 1 },
  { key: "releaseHeightAvg", label: "Rel Ht", digits: 1 },
  { key: "extensionAvg", label: "Exten", digits: 1 },
  { key: "tiltAvg", label: "Tilt", digits: 0, isTilt: true },
  { key: "vaaAvg", label: "VAA", digits: 1 },
  { key: "usagePct", label: "Usage%", digits: 0, isPct: true },
  { key: "zonePct", label: "Zone%", digits: 0, isPct: true },
  { key: "whiffPct", label: "Whiff%", digits: 0, isPct: true },
];

function fmtValue(statline: PitchTypeStatline | null, m: Metric): string {
  if (!statline) return "-";
  const v = statline[m.key];
  if (v === null || v === undefined) return "-";
  if (m.isTilt) return String(v);
  if (m.isPct) return `${Math.round((v as number) * 100)}%`;
  return (v as number).toFixed(m.digits);
}

function fmtDiff(current: PitchTypeStatline | null, season: PitchTypeStatline | null, m: Metric): string {
  if (m.isTilt) return "-";
  if (!current || !season) return "-";
  const cv = current[m.key];
  const sv = season[m.key];
  if (typeof cv !== "number" || typeof sv !== "number") return "-";
  const d = cv - sv;
  const formatted = m.isPct ? `${Math.round(d * 100)}%` : d.toFixed(m.digits);
  return d > 0 ? `+${formatted}` : formatted;
}

function HeaderCell({
  width,
  fontSize,
  paddingVertical,
  children,
  last = false,
}: {
  width: number;
  fontSize: number;
  paddingVertical: number;
  children: React.ReactNode;
  last?: boolean;
}) {
  return (
    <View style={{ width, borderRightWidth: last ? 0 : 0.75, borderRightColor: GRID_LINE }}>
      <Text style={{ fontSize, color: "white", fontWeight: 700, textAlign: "center", paddingVertical }}>{children}</Text>
    </View>
  );
}

function DataCell({
  width,
  fontSize,
  paddingVertical,
  children,
  bold = false,
  last = false,
}: {
  width: number;
  fontSize: number;
  paddingVertical: number;
  children: React.ReactNode;
  bold?: boolean;
  last?: boolean;
}) {
  return (
    <View style={{ width, paddingVertical, borderRightWidth: last ? 0 : 0.75, borderRightColor: GRID_LINE }}>
      <Text style={{ fontSize, fontWeight: bold ? 700 : 400, textAlign: "center" }}>{children}</Text>
    </View>
  );
}

type SubRowKind = "current" | "season" | "diff";

function cellsForRow(kind: SubRowKind, comparison: PitchTypeComparison): string[] {
  if (kind === "diff") return METRICS.map((m) => fmtDiff(comparison.current, comparison.season, m));
  const statline = kind === "current" ? comparison.current : comparison.season;
  return METRICS.map((m) => fmtValue(statline, m));
}

/** One Current/Season/Diff sub-row, spanning the pitch-type label + role label + every metric column, with a full-width line below (except the last sub-row, whose line comes from the next pitch type's own band border). */
function SubRow({
  kind,
  label,
  pitchLabel,
  comparison,
  showBottomBorder,
  sizing,
}: {
  kind: SubRowKind;
  label: string;
  pitchLabel: React.ReactNode | null;
  comparison: PitchTypeComparison;
  showBottomBorder: boolean;
  sizing: TableSizing;
}) {
  const cells = cellsForRow(kind, comparison);

  return (
    <View
      style={{
        flexDirection: "row",
        backgroundColor: ROW_COLORS[kind],
        borderBottomWidth: showBottomBorder ? 0.75 : 0,
        borderBottomColor: GRID_LINE,
      }}
    >
      <View
        style={{ width: sizing.labelCol, justifyContent: "center", borderRightWidth: 0.75, borderRightColor: GRID_LINE, paddingLeft: 2 }}
      >
        {pitchLabel}
      </View>
      <View style={{ width: sizing.roleCol, justifyContent: "center", borderRightWidth: 0.75, borderRightColor: GRID_LINE }}>
        <Text style={{ fontSize: sizing.roleLabelFontSize, textAlign: "center" }}>{label}</Text>
      </View>
      {METRICS.map((m, i) => (
        <DataCell
          key={m.key}
          width={sizing.metricCol}
          fontSize={sizing.dataFontSize}
          paddingVertical={sizing.dataPaddingV}
          bold={kind === "diff"}
          last={i === METRICS.length - 1}
        >
          {cells[i]}
        </DataCell>
      ))}
    </View>
  );
}

/**
 * The restored per-pitch-type Current/Season/Difference table — one banded
 * block per pitch type, matching the original Post Game Pitcher report's
 * structure. Grid lines throughout: a line under every Current/Season/Diff
 * row, and column dividers between every metric, so a dense table of
 * numbers stays easy to track across. `sizing` lets the page that embeds
 * this table scale font size, row padding, and column widths to fill its
 * own available space — see PitcherReportDocument's computeTableSizing.
 */
export function PitchTypeTable({ comparisons, sizing = DEFAULT_TABLE_SIZING }: { comparisons: PitchTypeComparison[]; sizing?: TableSizing }) {
  return (
    <View style={{ borderWidth: 1.5, borderColor: GRID_HEAVY }}>
      <View style={{ flexDirection: "row", backgroundColor: "#2a2a2a" }}>
        <HeaderCell width={sizing.labelCol} fontSize={sizing.headerFontSize} paddingVertical={sizing.headerPaddingV}>
          Pitch
        </HeaderCell>
        <HeaderCell width={sizing.roleCol} fontSize={sizing.headerFontSize} paddingVertical={sizing.headerPaddingV}>
          {""}
        </HeaderCell>
        {METRICS.map((m, i) => (
          <HeaderCell
            key={m.key}
            width={sizing.metricCol}
            fontSize={sizing.headerFontSize}
            paddingVertical={sizing.headerPaddingV}
            last={i === METRICS.length - 1}
          >
            {m.label}
          </HeaderCell>
        ))}
      </View>

      {comparisons.map((c) => (
        <View key={c.pitchType} style={{ borderTopWidth: 1.5, borderTopColor: GRID_HEAVY }}>
          <SubRow
            kind="current"
            label="Current"
            pitchLabel={
              <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
                <View style={{ width: 5, height: 5, borderRadius: 2.5, backgroundColor: pitchTypeColor(c.pitchType) }} />
                <Text style={{ fontSize: sizing.pitchLabelFontSize, fontWeight: 700 }}>{c.pitchType}</Text>
              </View>
            }
            comparison={c}
            showBottomBorder
            sizing={sizing}
          />
          <SubRow kind="season" label="Season" pitchLabel={null} comparison={c} showBottomBorder sizing={sizing} />
          <SubRow kind="diff" label="Diff" pitchLabel={null} comparison={c} showBottomBorder={false} sizing={sizing} />
        </View>
      ))}

      {comparisons.length === 0 && (
        <View style={{ padding: 6 }}>
          <Text style={{ fontSize: sizing.dataFontSize }}>No located pitches this session.</Text>
        </View>
      )}
    </View>
  );
}
