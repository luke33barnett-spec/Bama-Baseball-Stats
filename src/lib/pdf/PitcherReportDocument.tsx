import { Document, Page, View, Text } from "@react-pdf/renderer";
import { PitcherReportData, ReportPoint } from "@/lib/gameReports";
import { ReportHeader } from "@/lib/pdf/ReportHeader";
import { StatLineTable } from "@/lib/pdf/StatLineTable";
import { PitchTypeTable, TableSizing, DEFAULT_TABLE_SIZING } from "@/lib/pdf/PitchTypeTable";
import { PitchLocationBox, PITCH_BOX_ASPECT, computePitchDensity } from "@/lib/pdf/PitchLocationBox";
import { Legend } from "@/lib/pdf/Legend";
import { fmtPct } from "@/lib/pdf/reportFormat";
import { MUTED } from "@/lib/pdf/reportStyles";

// Printed double-sided, so the report is always two landscape pages: page 1
// is the tabular Current/Season/Diff pitch-type breakdown, page 2 is the two
// visual sections (location heat maps, whiffs & damage) that used to be
// squeezed under that table on a single page. Splitting them out gives both
// pages the full page height to size their own content against, instead of
// three sections fighting over one page's worth of room.
const PAGE_WIDTH = 792;
const PAGE_HEIGHT = 612;
const PAGE_PADDING = 22;
const AVAILABLE_WIDTH = PAGE_WIDTH - PAGE_PADDING * 2;
const AVAILABLE_HEIGHT = PAGE_HEIGHT - PAGE_PADDING * 2;

// ~48% of PitchLocationBox's own default (hitter report, MARKER_R=5.2) —
// these Whiffs & Damage boxes are small and the Season columns hold a
// whole season's worth of pitches with no sequence numbers to space them
// out, so even the first, more modest reduction here still overlapped
// heavily. Each shape's own size is still derived from this the same way
// (shapeSize's multipliers), so circles/squares/diamonds/triangles stay
// proportioned the same as the hitter report, just smaller throughout.
const PITCHER_MARKER_R = 2.5;

// Pitch-type table (page 1) — font size and column widths bumped by a fixed,
// modest amount (not dynamic: "Curveball", the longest pitch-type name, is
// what actually caps how big the label column's text can get before
// wrapping, not the page's available height) using the small width slack
// the table doesn't already use. Row *padding* is what actually fills the
// page vertically — it costs no width at all, so it scales freely with how
// few pitch types there are, down to a floor (never smaller than today's
// original) and up to a ceiling (so 2 pitch types doesn't turn into
// comically tall rows with the rest of the budget just left unused).
const TABLE_FONT_SIZE = 9;
const TABLE_ROLE_FONT_SIZE = 7.5;
const TABLE_LABEL_COL = 58;
const TABLE_ROLE_COL = 46;
const TABLE_METRIC_COL = 58;
const TABLE_MIN_PADDING = DEFAULT_TABLE_SIZING.dataPaddingV;
const TABLE_MAX_PADDING = 16;

// Fixed vertical chrome above the table on page 1: header + stat line
// table. Learned the hard way on page 2 that a tight estimate here
// silently overflows onto an extra page, so this one carries a real,
// deliberate safety margin (+40) rather than a bare-fit number — verify
// against a real render again if this page's other content changes.
const PAGE1_CHROME_HEIGHT = 100 + 40;

function computeTableSizing(pitchTypeCount: number): TableSizing {
  const rows = 1 + 3 * Math.max(pitchTypeCount, 1); // header row + Current/Season/Diff per pitch type
  const heightBudget = AVAILABLE_HEIGHT - PAGE1_CHROME_HEIGHT;
  const rawRowHeight = heightBudget / rows;
  const lineHeight = TABLE_FONT_SIZE * 1.2;
  const rawPadding = (rawRowHeight - lineHeight) / 2;
  const padding = Math.min(TABLE_MAX_PADDING, Math.max(TABLE_MIN_PADDING, rawPadding));

  return {
    labelCol: TABLE_LABEL_COL,
    roleCol: TABLE_ROLE_COL,
    metricCol: TABLE_METRIC_COL,
    headerFontSize: TABLE_FONT_SIZE,
    dataFontSize: TABLE_FONT_SIZE,
    pitchLabelFontSize: TABLE_FONT_SIZE,
    roleLabelFontSize: TABLE_ROLE_FONT_SIZE,
    headerPaddingV: padding,
    dataPaddingV: padding,
  };
}

// Location-by-pitch-type heat maps (page 2) — sized against both the page's
// width *and* its remaining height (after the fixed header/heading/legend
// chrome and the Whiffs & Damage row below), choosing whatever row count
// (1 group per row up to all of them on one row) yields the biggest box
// that still fits both. A pitcher with few pitch types wraps into more,
// bigger rows instead of sitting in one skinny row with blank space below
// it; MAX_LOCATION_BOX is still the ceiling either way.
const MAX_LOCATION_BOX = 150;
const MIN_LOCATION_BOX = 60; // preferred legibility floor — only binds at 6-7 pitch types
const ABSOLUTE_MIN_LOCATION_BOX = 35; // true floor — below this the box isn't legible at all; overflow is worse, so this only bites for an implausible pitch-type count
const LOCATION_GROUP_GAP = 14; // between one pitch type's group and the next, within a row
const LOCATION_INNER_GAP = 4; // between a group's own Current/Season pair
const LOCATION_LABEL_HEIGHT = 11; // one line of pitch-type label text + its marginBottom
const LOCATION_ROW_GAP = 10; // vertical gap between wrapped rows of groups

// Fixed vertical chrome on page 2 that isn't either chart section: the
// header, both section headings, and the legend. Calibrated against the
// actual rendered PDF (not hand-derived from react-pdf's font metrics,
// which aren't precisely known ahead of time) — verify against a real
// render again if this page's text content changes. Includes a real safety
// margin, not just a bare fit: an earlier estimate here left only ~2pt of
// slack before the Legend's own height, which overflowed it onto a third
// page for some real pitchers' data.
const PAGE2_CHROME_HEIGHT = 125 + 40;

// Whiffs & Damage (page 2) — this section already spans the page's full
// width (it's not sharing a row with anything), so its box size is driven
// by that width too, the same way the location boxes are, rather than a
// fixed constant — now that it has a dedicated page instead of sharing one
// with the pitch-type table and the location heat maps, there's room to
// size it up from the old fixed 72pt.
const METRIC_GAP = 20; // between the Whiffs block and the Damage block
const PERIOD_GAP = 10; // between a metric's Current and Season HandPairs
const HAND_GAP = 4; // between vs RHH and vs LHH within one HandPair
const METRIC_BLOCK_WIDTH = (AVAILABLE_WIDTH - METRIC_GAP) / 2;
const PERIOD_BLOCK_WIDTH = (METRIC_BLOCK_WIDTH - PERIOD_GAP) / 2;
const DOT_BOX = (PERIOD_BLOCK_WIDTH - HAND_GAP) / 2;
const WHIFF_DAMAGE_HEIGHT = 9 /* metric label */ + 7 /* period label */ + DOT_BOX * PITCH_BOX_ASPECT;

function rawLocationBoxWidth(count: number, perRow: number): number {
  return (AVAILABLE_WIDTH - (perRow - 1) * LOCATION_GROUP_GAP - perRow * LOCATION_INNER_GAP) / (perRow * 2);
}

interface LocationLayout {
  boxSize: number;
  perRow: number;
}

/**
 * Picks how many pitch-type groups sit on one row: tries every row count
 * from 1 (all groups, today's old single-row layout) up to one group per
 * row, and keeps whichever yields the largest box that still satisfies both
 * the row's width budget and the vertical budget for however many rows that
 * choice produces — so a pitcher with few pitch types gets bigger boxes
 * spread across more rows instead of one skinny row with blank space below.
 */
function computeLocationLayout(count: number, heightBudget: number): LocationLayout {
  if (count <= 0) return { boxSize: MIN_LOCATION_BOX, perRow: 1 };

  let best: LocationLayout = { boxSize: 0, perRow: count };
  for (let perRow = 1; perRow <= count; perRow++) {
    const rows = Math.ceil(count / perRow);
    const widthBox = rawLocationBoxWidth(count, perRow);
    const heightBox = (heightBudget - rows * LOCATION_LABEL_HEIGHT - (rows - 1) * LOCATION_ROW_GAP) / (rows * PITCH_BOX_ASPECT);
    const boxSize = Math.min(MAX_LOCATION_BOX, widthBox, heightBox);
    if (boxSize > best.boxSize) best = { boxSize, perRow };
  }
  // best.boxSize is already safe (Math.min of the width and height budgets
  // each iteration) — MIN_LOCATION_BOX used to be forced back on top of it
  // here as a legibility floor, overflowing the page whenever every row
  // configuration's height budget came in below it. ABSOLUTE_MIN_LOCATION_BOX
  // is the real floor: just enough to keep the box from collapsing to
  // nothing, for a pitch-type count implausible enough to need it.
  return { boxSize: Math.max(ABSOLUTE_MIN_LOCATION_BOX, best.boxSize), perRow: best.perRow };
}

type ByHand = { L: ReportPoint[]; R: ReportPoint[] };

function WhiffDamageMetric({ label, current, season }: { label: string; current: ByHand; season: ByHand }) {
  return (
    <View style={{ width: METRIC_BLOCK_WIDTH }}>
      <Text style={{ fontSize: 7, fontWeight: 700, marginBottom: 2 }}>{label}</Text>
      <View style={{ flexDirection: "row", gap: PERIOD_GAP }}>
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
      <View style={{ flexDirection: "row", gap: HAND_GAP }}>
        <View style={{ alignItems: "center" }}>
          <Text style={{ fontSize: 6, color: MUTED }}>vs RHH</Text>
          <PitchLocationBox width={DOT_BOX} height={DOT_BOX * PITCH_BOX_ASPECT} points={byHand.R} markerR={PITCHER_MARKER_R} uniformMarkerSize />
        </View>
        <View style={{ alignItems: "center" }}>
          <Text style={{ fontSize: 6, color: MUTED }}>vs LHH</Text>
          <PitchLocationBox width={DOT_BOX} height={DOT_BOX * PITCH_BOX_ASPECT} points={byHand.L} markerR={PITCHER_MARKER_R} uniformMarkerSize />
        </View>
      </View>
    </View>
  );
}

export function PitcherReportDocument({ data }: { data: PitcherReportData }) {
  const s = data.statLine;
  const pitchTypes = data.pitchTypeComparison.map((c) => c.pitchType);
  const tableSizing = computeTableSizing(pitchTypes.length);

  const locationHeightBudget = AVAILABLE_HEIGHT - PAGE2_CHROME_HEIGHT - WHIFF_DAMAGE_HEIGHT;
  const { boxSize: locationBox, perRow: locationPerRow } = computeLocationLayout(pitchTypes.length, locationHeightBudget);
  const locationRows: string[][] = [];
  for (let i = 0; i < pitchTypes.length; i += locationPerRow) {
    locationRows.push(pitchTypes.slice(i, i + locationPerRow));
  }

  return (
    <Document>
      {/* Page 1 — the tabular Current/Season/Diff pitch-type breakdown, which grows taller with more pitch types but never needs to share a page with the charts below it anymore. */}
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
            { label: "Pre 2K O/S %", value: fmtPct(s.pre2kPct) },
          ]}
        />

        <PitchTypeTable comparisons={data.pitchTypeComparison} sizing={tableSizing} />
      </Page>

      {/* Page 2 — the two visual sections, printed on the back of page 1, each now sized against a full page of its own instead of squeezed under the table above. */}
      <Page size="LETTER" orientation="landscape" style={{ padding: PAGE_PADDING, fontFamily: "Helvetica" }}>
        <ReportHeader playerName={data.playerName} title="Post Game Pitcher" sessionDate={data.sessionDate} />

        <Text style={{ fontSize: 8, fontWeight: 700, marginTop: 10, marginBottom: 4 }}>Location by Pitch Type — Current vs Season</Text>
        {pitchTypes.length === 0 ? (
          <Text style={{ fontSize: 8, color: MUTED }}>No located pitches this session.</Text>
        ) : (
          <View style={{ marginBottom: 10 }}>
            {locationRows.map((row, rowIdx) => (
              <View
                key={rowIdx}
                style={{ flexDirection: "row", gap: LOCATION_GROUP_GAP, marginTop: rowIdx === 0 ? 0 : LOCATION_ROW_GAP }}
              >
                {row.map((type) => (
                  <View key={type} style={{ alignItems: "center" }}>
                    <Text style={{ fontSize: 7, fontWeight: 700, marginBottom: 2 }}>{type}</Text>
                    <View style={{ flexDirection: "row", gap: LOCATION_INNER_GAP }}>
                      <View style={{ alignItems: "center" }}>
                        <Text style={{ fontSize: 6, color: MUTED, marginBottom: 1 }}>Current</Text>
                        <PitchLocationBox width={locationBox} height={locationBox * PITCH_BOX_ASPECT} heatMap={computePitchDensity(data.locationCurrentByPitchType[type] ?? [])} />
                      </View>
                      <View style={{ alignItems: "center" }}>
                        <Text style={{ fontSize: 6, color: MUTED, marginBottom: 1 }}>Season</Text>
                        <PitchLocationBox width={locationBox} height={locationBox * PITCH_BOX_ASPECT} heatMap={computePitchDensity(data.locationSeasonByPitchType[type] ?? [])} />
                      </View>
                    </View>
                  </View>
                ))}
              </View>
            ))}
          </View>
        )}

        <Text style={{ fontSize: 8, fontWeight: 700, marginBottom: 4 }}>Whiffs &amp; Damage (all pitch types) — Current vs Season</Text>
        <View style={{ flexDirection: "row", gap: METRIC_GAP }}>
          <WhiffDamageMetric label="Whiffs" current={data.whiffsCurrentByHand} season={data.whiffsSeasonByHand} />
          <WhiffDamageMetric label="Damage" current={data.damageCurrentByHand} season={data.damageSeasonByHand} />
        </View>

        <Legend pitchTypes={pitchTypes} />
      </Page>
    </Document>
  );
}
