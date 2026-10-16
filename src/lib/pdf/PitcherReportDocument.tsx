import { Document, Page, View, Text } from "@react-pdf/renderer";
import { PitcherReportData } from "@/lib/gameReports";
import { computeLocationHeatMap } from "@/lib/reportHeatMap";
import { ReportHeader } from "@/lib/pdf/ReportHeader";
import { StatLineTable } from "@/lib/pdf/StatLineTable";
import { ZoneBox } from "@/lib/pdf/ZoneBox";
import { Legend } from "@/lib/pdf/Legend";
import { fmtPct } from "@/lib/pdf/reportFormat";
import { MUTED } from "@/lib/pdf/reportStyles";

const LOCATION_BOX = 85;
const DOT_BOX = 95;

export function PitcherReportDocument({ data }: { data: PitcherReportData }) {
  const s = data.statLine;

  return (
    <Document>
      <Page size="LETTER" style={{ padding: 24, fontFamily: "Helvetica" }}>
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

        <Text style={{ fontSize: 8, fontWeight: 700, marginBottom: 4 }}>Location by Pitch Type</Text>
        {data.pitchTypes.length === 0 ? (
          <Text style={{ fontSize: 8, color: MUTED }}>No located pitches this session.</Text>
        ) : (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 10 }}>
            {data.pitchTypes.map((type) => (
              <View key={type} style={{ alignItems: "center" }}>
                <Text style={{ fontSize: 7, fontWeight: 700, marginBottom: 2 }}>{type}</Text>
                <ZoneBox width={LOCATION_BOX} height={LOCATION_BOX * 1.15} heatMap={computeLocationHeatMap(data.locationByPitchType[type])} />
              </View>
            ))}
          </View>
        )}

        <Text style={{ fontSize: 8, fontWeight: 700, marginBottom: 4 }}>Whiffs &amp; Damage</Text>
        <View style={{ flexDirection: "row", justifyContent: "flex-start", gap: 14 }}>
          {[
            ["Whiffs vs RHH", data.whiffsByHand.R],
            ["Whiffs vs LHH", data.whiffsByHand.L],
            ["Damage vs RHH", data.damageByHand.R],
            ["Damage vs LHH", data.damageByHand.L],
          ].map(([label, pts]) => (
            <View key={label as string} style={{ alignItems: "center" }}>
              <Text style={{ fontSize: 7, fontWeight: 700, marginBottom: 2 }}>{label as string}</Text>
              <ZoneBox width={DOT_BOX} height={DOT_BOX * 1.15} points={pts as PitcherReportData["whiffsByHand"]["L"]} />
            </View>
          ))}
        </View>

        <Legend pitchTypes={data.pitchTypes} />
      </Page>
    </Document>
  );
}
