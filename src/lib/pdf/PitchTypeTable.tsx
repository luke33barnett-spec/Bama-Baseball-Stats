import { View, Text } from "@react-pdf/renderer";
import { PitchTypeComparison, PitchTypeStatline } from "@/lib/gameReports";
import { BORDER, CRIMSON_TINT, pitchTypeColor } from "@/lib/pdf/reportStyles";

const LABEL_COL = 52;
const ROLE_COL = 42;
const METRIC_COL = 54;
const ROW_BORDER = "#e3dcd9"; // lighter than the pitch-type band divider (BORDER), for the Current/Season/Diff sub-row lines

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

function HeaderCell({ width, children, last = false }: { width: number; children: React.ReactNode; last?: boolean }) {
  return (
    <View style={{ width, borderRightWidth: last ? 0 : 0.5, borderRightColor: "#555" }}>
      <Text style={{ fontSize: 6.5, color: "white", fontWeight: 700, textAlign: "center", paddingVertical: 2 }}>{children}</Text>
    </View>
  );
}

function DataCell({ width, children, bold = false, last = false }: { width: number; children: React.ReactNode; bold?: boolean; last?: boolean }) {
  return (
    <View style={{ width, paddingVertical: 2.5, borderRightWidth: last ? 0 : 0.5, borderRightColor: BORDER }}>
      <Text style={{ fontSize: 6.5, fontWeight: bold ? 700 : 400, textAlign: "center" }}>{children}</Text>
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
}: {
  kind: SubRowKind;
  label: string;
  pitchLabel: React.ReactNode | null;
  comparison: PitchTypeComparison;
  showBottomBorder: boolean;
}) {
  const cells = cellsForRow(kind, comparison);

  return (
    <View style={{ flexDirection: "row", borderBottomWidth: showBottomBorder ? 0.5 : 0, borderBottomColor: ROW_BORDER }}>
      <View style={{ width: LABEL_COL, justifyContent: "center", borderRightWidth: 0.5, borderRightColor: BORDER, paddingLeft: 2 }}>
        {pitchLabel}
      </View>
      <View style={{ width: ROLE_COL, justifyContent: "center", borderRightWidth: 0.5, borderRightColor: BORDER }}>
        <Text style={{ fontSize: 6, textAlign: "center" }}>{label}</Text>
      </View>
      {METRICS.map((m, i) => (
        <DataCell key={m.key} width={METRIC_COL} bold={kind === "diff"} last={i === METRICS.length - 1}>
          {cells[i]}
        </DataCell>
      ))}
    </View>
  );
}

/** The restored per-pitch-type Current/Season/Difference table — one banded block per pitch type, matching the original Post Game Pitcher report's structure. Grid lines throughout: a line under every Current/Season/Diff row, and column dividers between every metric, so a dense table of numbers stays easy to track across. */
export function PitchTypeTable({ comparisons }: { comparisons: PitchTypeComparison[] }) {
  return (
    <View style={{ borderWidth: 1, borderColor: BORDER }}>
      <View style={{ flexDirection: "row", backgroundColor: "#2a2a2a" }}>
        <HeaderCell width={LABEL_COL}>Pitch</HeaderCell>
        <HeaderCell width={ROLE_COL}>{""}</HeaderCell>
        {METRICS.map((m, i) => (
          <HeaderCell key={m.key} width={METRIC_COL} last={i === METRICS.length - 1}>
            {m.label}
          </HeaderCell>
        ))}
      </View>

      {comparisons.map((c, i) => (
        <View key={c.pitchType} style={{ backgroundColor: i % 2 === 0 ? "#ffffff" : CRIMSON_TINT, borderTopWidth: 1, borderTopColor: BORDER }}>
          <SubRow
            kind="current"
            label="Current"
            pitchLabel={
              <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
                <View style={{ width: 5, height: 5, borderRadius: 2.5, backgroundColor: pitchTypeColor(c.pitchType) }} />
                <Text style={{ fontSize: 6.5, fontWeight: 700 }}>{c.pitchType}</Text>
              </View>
            }
            comparison={c}
            showBottomBorder
          />
          <SubRow kind="season" label="Season" pitchLabel={null} comparison={c} showBottomBorder />
          <SubRow kind="diff" label="Diff" pitchLabel={null} comparison={c} showBottomBorder={false} />
        </View>
      ))}

      {comparisons.length === 0 && (
        <View style={{ padding: 6 }}>
          <Text style={{ fontSize: 7 }}>No located pitches this session.</Text>
        </View>
      )}
    </View>
  );
}
