import { Document, Page, View, Text } from "@react-pdf/renderer";
import { PitcherReportData, ReportPoint } from "@/lib/gameReports";
import { computeLocationHeatMap } from "@/lib/reportHeatMap";
import { ReportHeader } from "@/lib/pdf/ReportHeader";
import { StatLineTable } from "@/lib/pdf/StatLineTable";
import { PitchTypeTable } from "@/lib/pdf/PitchTypeTable";
import { ZoneBox } from "@/lib/pdf/ZoneBox";
import { Legend } from "@/lib/pdf/Legend";
import { fmtPct } from "@/lib/pdf/reportFormat";
import { MUTED } from "@/lib/pdf/reportStyles";

const DOT_BOX = 72;

// Landscape LETTER page minus its own padding (kept in sync with the <Page>
// style below) — the row of per-pitch-type location boxes fills exactly
// this width, growing each box when a pitcher has fewer pitch types rather
// than leaving blank space, and never shrinking below REFERENCE_BOX even for
// 6-7 types — that just wraps to a second line instead.
const PAGE_WIDTH = 792;
const PAGE_PADDING = 22;
const AVAILABLE_WIDTH = PAGE_WIDTH - PAGE_PADDING * 2;
const MAX_LOCATION_BOX = 150;
const LOCATION_GROUP_GAP = 14; // between one pitch type's group and the next
const LOCATION_INNER_GAP = 4; // between a group's own Current/Season pair

function rawLocationBoxSize(pitchTypeCount: number): number {
  return (AVAILABLE_WIDTH - (pitchTypeCount - 1) * LOCATION_GROUP_GAP - pitchTypeCount * LOCATION_INNER_GAP) / (pitchTypeCount * 2);
}

// Five pitch types is the pitching coach's own reference point ("if a guy
// has five pitches, it's the same size as it is now") — derived from the
// sizing formula itself rather than a separately hand-picked constant, so
// it's always exactly the size that fills one row at 5, never drifting out
// of sync if the page width or gaps change later.
const REFERENCE_BOX = rawLocationBoxSize(5);

function computeLocationBoxSize(pitchTypeCount: number): number {
  if (pitchTypeCount <= 0) return REFERENCE_BOX;
  return Math.min(MAX_LOCATION_BOX, Math.max(REFERENCE_BOX, rawLocationBoxSize(pitchTypeCount)));
}

type ByHand = { L: ReportPoint[]; R: ReportPoint[] };

function WhiffDamageMetric({ label, current, season }: { label: string; current: ByHand; season: ByHand }) {
  return (
    <View>
      <Text style={{ fontSize: 7, fontWeight: 700, marginBottom: 2 }}>{label}</Text>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <HandPair label="Current" byHand={current} />
        <HandPair label="Season" byHand={season} />
      </View>
    </View>
  );
}

function HandPair({ label, byHand }: { label: string; byHand: ByHand }) {
  return (
    <View>
      <Text style={{ fontSize: 6, color: MUTED, marginBottom: 1, textAlign: "center" }}>{label}</Text>
      <View style={{ flexDirection: "row", gap: 4 }}>
        <View style={{ alignItems: "center" }}>
          <Text style={{ fontSize: 6, color: MUTED }}>vs RHH</Text>
          <ZoneBox width={DOT_BOX} height={DOT_BOX * 1.15} points={byHand.R} />
        </View>
        <View style={{ alignItems: "center" }}>
          <Text style={{ fontSize: 6, color: MUTED }}>vs LHH</Text>
          <ZoneBox width={DOT_BOX} height={DOT_BOX * 1.15} points={byHand.L} />
        </View>
      </View>
    </View>
  );
}

export function PitcherReportDocument({ data }: { data: PitcherReportData }) {
  const s = data.statLine;
  const pitchTypes = data.pitchTypeComparison.map((c) => c.pitchType);
  const locationBox = computeLocationBoxSize(pitchTypes.length);

  return (
    <Document>
      <Page size="LETTER" orientation="landscape" style={{ padding: PAGE_PADDING, fontFamily: "Helvetica" }}>
        <ReportHeader playerName={data.playerName} title="Post Game Pitcher" sessionDate={data.sessionDate} />

        <StatLineTable
          cells={[
            { label: "Pitches", value: String(s.pitches) },
            { label: "K %", value: fmtPct(s.kPct) },
            { label: "BB %", value: fmtPct(s.bbPct) },
            { label: "FPS %", value: fmtPct(s.fpsPct) },
            { label: "A3P %", value: fmtPct(s.a3pPct) },
            { label: "LOO %", value: fmtPct(s.looPct) },
            { label: "Pre 2K %", value: fmtPct(s.pre2kPct) },
          ]}
        />

        <PitchTypeTable comparisons={data.pitchTypeComparison} />

        <Text style={{ fontSize: 8, fontWeight: 700, marginTop: 10, marginBottom: 4 }}>Location by Pitch Type — Current vs Season</Text>
        {pitchTypes.length === 0 ? (
          <Text style={{ fontSize: 8, color: MUTED }}>No located pitches this session.</Text>
        ) : (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: LOCATION_GROUP_GAP, marginBottom: 10 }}>
            {pitchTypes.map((type) => (
              <View key={type} style={{ alignItems: "center" }}>
                <Text style={{ fontSize: 7, fontWeight: 700, marginBottom: 2 }}>{type}</Text>
                <View style={{ flexDirection: "row", gap: LOCATION_INNER_GAP }}>
                  <View style={{ alignItems: "center" }}>
                    <Text style={{ fontSize: 6, color: MUTED, marginBottom: 1 }}>Current</Text>
                    <ZoneBox width={locationBox} height={locationBox * 1.15} heatMap={computeLocationHeatMap(data.locationCurrentByPitchType[type] ?? [])} />
                  </View>
                  <View style={{ alignItems: "center" }}>
                    <Text style={{ fontSize: 6, color: MUTED, marginBottom: 1 }}>Season</Text>
                    <ZoneBox width={locationBox} height={locationBox * 1.15} heatMap={computeLocationHeatMap(data.locationSeasonByPitchType[type] ?? [])} />
                  </View>
                </View>
              </View>
            ))}
          </View>
        )}

        <Text style={{ fontSize: 8, fontWeight: 700, marginBottom: 4 }}>Whiffs &amp; Damage (all pitch types) — Current vs Season</Text>
        <View style={{ flexDirection: "row", gap: 20 }}>
          <WhiffDamageMetric label="Whiffs" current={data.whiffsCurrentByHand} season={data.whiffsSeasonByHand} />
          <WhiffDamageMetric label="Damage" current={data.damageCurrentByHand} season={data.damageSeasonByHand} />
        </View>

        <Legend pitchTypes={pitchTypes} />
      </Page>
    </Document>
  );
}
