import { View, Text } from "@react-pdf/renderer";
import { PitchTypeComparison, PitchTypeStatline } from "@/lib/gameReports";
import { BORDER, CRIMSON_TINT, pitchTypeColor } from "@/lib/pdf/reportStyles";

const LABEL_COL = 52;
const ROLE_COL = 42;
const METRIC_COL = 54;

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

function Cell({ width, children, bold = false }: { width: number; children: React.ReactNode; bold?: boolean }) {
  return (
    <View style={{ width, paddingVertical: 2, justifyContent: "center" }}>
      <Text style={{ fontSize: 6.5, fontWeight: bold ? 700 : 400, textAlign: "center" }}>{children}</Text>
    </View>
  );
}

/** The restored per-pitch-type Current/Season/Difference table — one banded block per pitch type, matching the original Post Game Pitcher report's structure. */
export function PitchTypeTable({ comparisons }: { comparisons: PitchTypeComparison[] }) {
  return (
    <View style={{ borderWidth: 1, borderColor: BORDER }}>
      <View style={{ flexDirection: "row", backgroundColor: "#2a2a2a" }}>
        <View style={{ width: LABEL_COL }}>
          <Text style={{ fontSize: 6.5, color: "white", fontWeight: 700, textAlign: "center", paddingVertical: 2 }}>Pitch</Text>
        </View>
        <View style={{ width: ROLE_COL }}>
          <Text style={{ fontSize: 6.5, color: "white", fontWeight: 700, textAlign: "center", paddingVertical: 2 }}></Text>
        </View>
        {METRICS.map((m) => (
          <View key={m.key} style={{ width: METRIC_COL }}>
            <Text style={{ fontSize: 6.5, color: "white", fontWeight: 700, textAlign: "center", paddingVertical: 2 }}>{m.label}</Text>
          </View>
        ))}
      </View>

      {comparisons.map((c, i) => (
        <View
          key={c.pitchType}
          style={{
            flexDirection: "row",
            backgroundColor: i % 2 === 0 ? "#ffffff" : CRIMSON_TINT,
            borderTopWidth: 1,
            borderTopColor: BORDER,
          }}
        >
          <View style={{ width: LABEL_COL, justifyContent: "center", alignItems: "center", flexDirection: "row", gap: 3, paddingLeft: 2 }}>
            <View style={{ width: 5, height: 5, borderRadius: 2.5, backgroundColor: pitchTypeColor(c.pitchType) }} />
            <Text style={{ fontSize: 6.5, fontWeight: 700 }}>{c.pitchType}</Text>
          </View>
          <View style={{ width: ROLE_COL }}>
            {["Current", "Season", "Diff"].map((label) => (
              <Text key={label} style={{ fontSize: 6, textAlign: "center", paddingVertical: 2.5 }}>
                {label}
              </Text>
            ))}
          </View>
          <View style={{ flexDirection: "row" }}>
            {METRICS.map((m) => (
              <View key={m.key} style={{ width: METRIC_COL }}>
                <Cell width={METRIC_COL}>{fmtValue(c.current, m)}</Cell>
                <Cell width={METRIC_COL}>{fmtValue(c.season, m)}</Cell>
                <Cell width={METRIC_COL} bold>
                  {fmtDiff(c.current, c.season, m)}
                </Cell>
              </View>
            ))}
          </View>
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
