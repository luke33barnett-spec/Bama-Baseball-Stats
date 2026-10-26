import { Document, Page, View, Text } from "@react-pdf/renderer";
import { HitterReportData } from "@/lib/gameReports";
import { ReportHeader } from "@/lib/pdf/ReportHeader";
import { StatLineTable } from "@/lib/pdf/StatLineTable";
import { ZoneBox, PLATE_STRIP_RATIO, plateStripHeight } from "@/lib/pdf/ZoneBox";
import { Legend } from "@/lib/pdf/Legend";
import { SprayChart } from "@/lib/pdf/SprayChart";
import { fmtNum, fmtPct } from "@/lib/pdf/reportFormat";
import { BORDER, MUTED } from "@/lib/pdf/reportStyles";
import { computeFillBoxWidth, computeFillLayout } from "@/lib/pdf/boxSizing";

// Landscape LETTER minus its own padding (kept in sync with the <Page>
// style below) — both the top summary-box row and the per-PA grid below
// size their boxes to fill this width, growing them when there's less
// content instead of leaving blank space, and never shrinking below the
// old portrait page's box size.
const PAGE_WIDTH = 792;
const PAGE_HEIGHT = 612;
const PAGE_PADDING = 22;
const AVAILABLE_WIDTH = PAGE_WIDTH - PAGE_PADDING * 2;
const AVAILABLE_HEIGHT = PAGE_HEIGHT - PAGE_PADDING * 2;
const OLD_BOX_W = 95;
const BOX_ASPECT = 110 / 95; // old portrait box's height:width ratio, kept for every zone box here

const TOP_BOX_GAP = 10;
const TOP_BOX_COUNT = 5; // Swings RHP/LHP, Whiffs RHP/LHP, Spray — always exactly these five
const TOP_BOX_W = computeFillBoxWidth(TOP_BOX_COUNT, {
  availableWidth: AVAILABLE_WIDTH,
  maxPerRow: TOP_BOX_COUNT,
  gap: TOP_BOX_GAP,
  minBox: OLD_BOX_W,
  maxBox: 150,
});
const TOP_BOX_H = TOP_BOX_W * BOX_ASPECT; // the zone's own height — ZoneBox's showPlate adds the diagram below this, not out of it
const TOP_BOX_TOTAL_H = TOP_BOX_H + plateStripHeight(TOP_BOX_W); // what the row actually needs to reserve
const TOP_BOX_ROW_HEIGHT = 11 /* label line */ + TOP_BOX_TOTAL_H + 4; /* row's own marginBottom */

// Fixed vertical chrome before the PA grid — header, stat line table, and
// legend. Calibrated against the actual rendered PDF (not hand-derived from
// react-pdf's font metrics, which aren't precisely known ahead of time).
// Includes a real safety margin: the analogous pitcher-report estimate left
// only ~2pt of slack and overflowed onto an extra page for some real data.
const PAGE_CHROME_HEIGHT = 125 + 40;

const PA_GAP = 8;
const PA_ROW_GAP = 8; // vertical gap between wrapped PA rows
const PA_LABEL_HEIGHT = 15; // PA/opponent label lines above each zone box
const PA_MAX_PER_ROW = 7;
const PA_BOX_MAX = 190;

export function HitterReportDocument({ data }: { data: HitterReportData }) {
  const s = data.statLine;
  const pitchTypes = [...new Set([...data.swingsByHand.L, ...data.swingsByHand.R, ...data.whiffsByHand.L, ...data.whiffsByHand.R].map((p) => p.pitchType).filter((t): t is string => !!t))].sort();

  const paCount = data.paSequences.length;
  const paHeightBudget = AVAILABLE_HEIGHT - PAGE_CHROME_HEIGHT - TOP_BOX_ROW_HEIGHT;
  const { boxSize: paBoxW, perRow: paPerRow } = computeFillLayout(paCount, {
    availableWidth: AVAILABLE_WIDTH,
    maxPerRow: PA_MAX_PER_ROW,
    gap: PA_GAP,
    minBox: OLD_BOX_W,
    maxBox: PA_BOX_MAX,
    heightBudget: paHeightBudget,
    labelHeight: PA_LABEL_HEIGHT,
    rowGap: PA_ROW_GAP,
    aspect: BOX_ASPECT + PLATE_STRIP_RATIO, // zone + the plate diagram below it, so the solver doesn't under-budget the row
  });
  const paZoneH = paBoxW * BOX_ASPECT; // the zone's own height — passed to ZoneBox, which adds the diagram below it
  const paBoxTotalH = paZoneH + plateStripHeight(paBoxW); // full cell footprint, for container/centering math

  const paRows: (typeof data.paSequences)[number][][] = [];
  for (let i = 0; i < data.paSequences.length; i += paPerRow) {
    paRows.push(data.paSequences.slice(i, i + paPerRow));
  }

  return (
    <Document>
      <Page size="LETTER" orientation="landscape" style={{ padding: PAGE_PADDING, fontFamily: "Helvetica" }}>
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

        <View style={{ flexDirection: "row", gap: TOP_BOX_GAP, marginBottom: 4 }}>
          {[
            ["Swings vs RHP", data.swingsByHand.R],
            ["Swings vs LHP", data.swingsByHand.L],
            ["Whiffs vs RHP", data.whiffsByHand.R],
            ["Whiffs vs LHP", data.whiffsByHand.L],
          ].map(([label, pts]) => (
            <View key={label as string} style={{ alignItems: "center" }}>
              <Text style={{ fontSize: 7, fontWeight: 700, marginBottom: 2 }}>{label as string}</Text>
              <ZoneBox width={TOP_BOX_W} height={TOP_BOX_H} points={pts as HitterReportData["swingsByHand"]["L"]} showPlate />
            </View>
          ))}
          <View style={{ alignItems: "center" }}>
            <Text style={{ fontSize: 7, fontWeight: 700, marginBottom: 2 }}>Exit Velocity Spray</Text>
            <SprayChart width={TOP_BOX_W} height={TOP_BOX_H} points={data.spray} />
          </View>
        </View>

        <Legend pitchTypes={pitchTypes} />

        {paCount === 0 ? (
          <Text style={{ fontSize: 8, color: MUTED, marginTop: 6 }}>No plate appearances recorded this session.</Text>
        ) : (
          paRows.map((row, rowIdx) => (
            <View key={rowIdx} style={{ flexDirection: "row", gap: PA_GAP, marginTop: PA_ROW_GAP }}>
              {Array.from({ length: paPerRow }).map((_, colIdx) => {
                const pa = row[colIdx];
                return (
                  <View
                    key={colIdx}
                    style={{ alignItems: "center", width: paBoxW, borderWidth: 1, borderColor: BORDER, paddingTop: 3, paddingBottom: 4 }}
                  >
                    {pa ? (
                      <>
                        <Text style={{ fontSize: 7, fontWeight: 700, textAlign: "center" }}>
                          PA: {pa.paNumber} {pa.resultLabel}
                        </Text>
                        <Text style={{ fontSize: 6.5, color: MUTED, textAlign: "center", marginBottom: 2 }}>
                          {pa.opponentName ?? "Unknown"} {pa.opponentHand ? `(${pa.opponentHand}HP)` : ""}
                        </Text>
                        <ZoneBox width={paBoxW - 6} height={paZoneH - 6} points={pa.pitches} numbered showPlate />
                      </>
                    ) : (
                      <Text style={{ fontSize: 7, fontWeight: 700, textAlign: "center", marginTop: (paBoxTotalH - 6) / 2 - 6 }}>Did Not Occur</Text>
                    )}
                  </View>
                );
              })}
            </View>
          ))
        )}
      </Page>
    </Document>
  );
}
