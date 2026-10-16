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

const LOCATION_BOX = 72;
const DOT_BOX = 72;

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

  return (
    <Document>
      <Page size="LETTER" orientation="landscape" style={{ padding: 22, fontFamily: "Helvetica" }}>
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
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 14, marginBottom: 10 }}>
            {pitchTypes.map((type) => (
              <View key={type} style={{ alignItems: "center" }}>
                <Text style={{ fontSize: 7, fontWeight: 700, marginBottom: 2 }}>{type}</Text>
                <View style={{ flexDirection: "row", gap: 4 }}>
                  <View style={{ alignItems: "center" }}>
                    <Text style={{ fontSize: 6, color: MUTED, marginBottom: 1 }}>Current</Text>
                    <ZoneBox width={LOCATION_BOX} height={LOCATION_BOX * 1.15} heatMap={computeLocationHeatMap(data.locationCurrentByPitchType[type] ?? [])} />
                  </View>
                  <View style={{ alignItems: "center" }}>
                    <Text style={{ fontSize: 6, color: MUTED, marginBottom: 1 }}>Season</Text>
                    <ZoneBox width={LOCATION_BOX} height={LOCATION_BOX * 1.15} heatMap={computeLocationHeatMap(data.locationSeasonByPitchType[type] ?? [])} />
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
