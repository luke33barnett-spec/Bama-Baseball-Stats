import { Document, Page, View, Text } from "@react-pdf/renderer";
import { HitterReportData } from "@/lib/gameReports";
import { ReportHeader } from "@/lib/pdf/ReportHeader";
import { StatLineTable } from "@/lib/pdf/StatLineTable";
import { ZoneBox } from "@/lib/pdf/ZoneBox";
import { Legend } from "@/lib/pdf/Legend";
import { SprayChart } from "@/lib/pdf/SprayChart";
import { fmtNum, fmtPct } from "@/lib/pdf/reportFormat";
import { BORDER, MUTED } from "@/lib/pdf/reportStyles";

const BOX_W = 95;
const BOX_H = 110;
const PA_PER_ROW = 5;

export function HitterReportDocument({ data }: { data: HitterReportData }) {
  const s = data.statLine;
  const pitchTypes = [...new Set([...data.swingsByHand.L, ...data.swingsByHand.R, ...data.whiffsByHand.L, ...data.whiffsByHand.R].map((p) => p.pitchType).filter((t): t is string => !!t))].sort();

  const paRows: (typeof data.paSequences)[number][][] = [];
  for (let i = 0; i < data.paSequences.length; i += PA_PER_ROW) {
    paRows.push(data.paSequences.slice(i, i + PA_PER_ROW));
  }
  if (paRows.length === 0) paRows.push([]);

  return (
    <Document>
      <Page size="LETTER" style={{ padding: 24, fontFamily: "Helvetica" }}>
        <ReportHeader playerName={data.playerName} title="Post Game Report" sessionDate={data.sessionDate} />

        <StatLineTable
          cells={[
            { label: "PAs", value: String(s.pas) },
            { label: "Pitches", value: String(s.pitches) },
            { label: "Hits", value: String(s.hits) },
            { label: "XBH", value: String(s.xbh) },
            { label: "Walks", value: String(s.walks) },
            { label: "Strikeouts", value: String(s.strikeouts) },
            { label: "BIP", value: String(s.bip) },
            { label: "Max EV", value: fmtNum(s.maxEv) },
            { label: "Swing %", value: fmtPct(s.swingPct) },
            { label: "Z-Swing %", value: fmtPct(s.zSwingPct) },
            { label: "Chase %", value: fmtPct(s.chasePct) },
            { label: "Whiff %", value: fmtPct(s.whiffPct) },
            { label: "Strike %", value: fmtPct(s.strikePct) },
            { label: "Ball %", value: fmtPct(s.ballPct) },
          ]}
        />

        <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 4 }}>
          {[
            ["Swings vs RHP", data.swingsByHand.R],
            ["Swings vs LHP", data.swingsByHand.L],
            ["Whiffs vs RHP", data.whiffsByHand.R],
            ["Whiffs vs LHP", data.whiffsByHand.L],
          ].map(([label, pts]) => (
            <View key={label as string} style={{ alignItems: "center" }}>
              <Text style={{ fontSize: 7, fontWeight: 700, marginBottom: 2 }}>{label as string}</Text>
              <ZoneBox width={BOX_W} height={BOX_H} points={pts as HitterReportData["swingsByHand"]["L"]} />
            </View>
          ))}
          <View style={{ alignItems: "center" }}>
            <Text style={{ fontSize: 7, fontWeight: 700, marginBottom: 2 }}>Exit Velocity Spray</Text>
            <SprayChart width={BOX_W} height={BOX_H} points={data.spray} />
          </View>
        </View>

        <Legend pitchTypes={pitchTypes} />

        {data.paSequences.length === 0 && <Text style={{ fontSize: 8, color: MUTED, marginTop: 6 }}>No plate appearances recorded this session.</Text>}

        {paRows.map((row, rowIdx) => (
          <View key={rowIdx} style={{ flexDirection: "row", justifyContent: "flex-start", gap: 8, marginTop: 8 }}>
            {Array.from({ length: PA_PER_ROW }).map((_, colIdx) => {
              const pa = row[colIdx];
              return (
                <View key={colIdx} style={{ alignItems: "center", width: BOX_W, borderWidth: 1, borderColor: BORDER, paddingTop: 3, paddingBottom: 4 }}>
                  {pa ? (
                    <>
                      <Text style={{ fontSize: 7, fontWeight: 700, textAlign: "center" }}>
                        PA: {pa.paNumber} {pa.resultLabel}
                      </Text>
                      <Text style={{ fontSize: 6.5, color: MUTED, textAlign: "center", marginBottom: 2 }}>
                        {pa.opponentName ?? "Unknown"} {pa.opponentHand ? `(${pa.opponentHand}HP)` : ""}
                      </Text>
                      <ZoneBox width={BOX_W - 6} height={BOX_H - 6} points={pa.pitches} numbered />
                    </>
                  ) : (
                    <>
                      <Text style={{ fontSize: 7, fontWeight: 700, textAlign: "center", marginTop: (BOX_H - 6) / 2 - 6 }}>Did Not Occur</Text>
                    </>
                  )}
                </View>
              );
            })}
          </View>
        ))}
      </Page>
    </Document>
  );
}
