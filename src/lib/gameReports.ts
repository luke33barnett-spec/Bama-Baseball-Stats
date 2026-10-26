/**
 * Computes the data behind a Post Game Report PDF (one per player, per
 * session date, per role) from the same per-pitch Trackman rows the rest of
 * the import pipeline already parses — nothing here is persisted; it's
 * recomputed fresh at import time and handed straight to the PDF renderer.
 */
import {
  TrackmanPitcherRow,
  TrackmanRow,
  circularMeanTiltDegrees,
  formatTiltDegrees,
  isBarrel,
  isInZone,
  isStrike,
  isSwing,
  isWhiff,
  normalizeHand,
  paKey,
} from "@/lib/trackman";

function round(n: number, digits = 3): number {
  const factor = 10 ** digits;
  return Math.round(n * factor) / factor;
}

function pct(numerator: number, denominator: number): number | null {
  return denominator > 0 ? round(numerator / denominator) : null;
}

function avg(values: number[], digits = 1): number | null {
  if (values.length === 0) return null;
  return round(values.reduce((a, b) => a + b, 0) / values.length, digits);
}

function groupByKey<T>(rows: T[], key: (r: T) => string): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const r of rows) {
    const k = key(r);
    if (!map.has(k)) map.set(k, []);
    map.get(k)!.push(r);
  }
  return map;
}

/** The pitching coach's standard order, regardless of usage — a report always lists whichever of these a pitcher threw in this fixed order, not sorted by how often each was thrown. */
const PITCH_TYPE_ORDER = ["Fastball", "Sinker", "Cutter", "Slider", "Curveball", "Changeup", "Splitter"];

/** Known types in PITCH_TYPE_ORDER first (in that order), anything else after, alphabetically. */
function comparePitchTypeOrder(a: string, b: string): number {
  const ai = PITCH_TYPE_ORDER.indexOf(a);
  const bi = PITCH_TYPE_ORDER.indexOf(b);
  if (ai !== -1 && bi !== -1) return ai - bi;
  if (ai !== -1) return -1;
  if (bi !== -1) return 1;
  return a.localeCompare(b);
}

/** Fastball-family pitches (thrown near fastball velocity) — everything else (Slider, Curveball, Changeup, Splitter, and any other/unrecognized pitch type) counts as off-speed for Pre 2K O/S %. A pitch with no classification at all (pitchType === null) is excluded rather than assumed either way. */
const FASTBALL_FAMILY = new Set(["Fastball", "Sinker", "Cutter"]);
function isOffSpeed(pitchType: string | null): boolean {
  return pitchType !== null && !FASTBALL_FAMILY.has(pitchType);
}

export interface ReportPoint {
  x: number;
  z: number;
  pitchType: string | null;
  pitchCall: string;
}

export interface SprayPoint {
  bearing: number;
  distance: number;
  pitchType: string | null;
  playResult: string;
}

/** Labels a plate appearance's outcome from its deciding pitch — the hand-tracked style of a coach's own scorebook, not a raw Trackman enum value. */
function paOutcomeLabel(lastRow: { pitchCall: string; korBB: string | null; playResult: string | null; taggedHitType?: string | null }): string {
  if (lastRow.pitchCall === "HitByPitch") return "Hit By Pitch";
  if (lastRow.korBB === "Strikeout") return "Strikeout";
  if (lastRow.korBB === "Walk") return "Walk";
  if (lastRow.playResult === null) return "-";
  if (lastRow.playResult === "Out") {
    switch (lastRow.taggedHitType) {
      case "GroundBall":
        return "Ground Out";
      case "FlyBall":
        return "Fly Out";
      case "LineDrive":
        return "Line Out";
      case "Popup":
        return "Pop Out";
      default:
        return "Out";
    }
  }
  if (lastRow.playResult === "HomeRun") return "Home Run";
  if (lastRow.playResult === "FieldersChoice") return "Fielder's Choice";
  return lastRow.playResult;
}

// ---------- Hitter report ----------

export interface PASequencePitch extends ReportPoint {
  seq: number;
}

export interface PASequence {
  paNumber: number;
  resultLabel: string;
  opponentName: string | null; // opposing pitcher, "Last, First"
  opponentHand: "L" | "R" | null;
  pitches: PASequencePitch[];
}

export interface HitterReportStatLine {
  pas: number;
  pitches: number;
  hits: number;
  xbh: number;
  walks: number;
  strikeouts: number;
  bip: number;
  maxEv: number | null;
  swingPct: number | null;
  zSwingPct: number | null;
  chasePct: number | null;
  whiffPct: number | null;
  strikePct: number | null;
  ballPct: number | null;
}

export interface HitterReportData {
  playerName: string;
  sessionDate: Date;
  opponentLabel: string | null;
  statLine: HitterReportStatLine;
  swingsByHand: { L: ReportPoint[]; R: ReportPoint[] };
  whiffsByHand: { L: ReportPoint[]; R: ReportPoint[] };
  spray: SprayPoint[];
  paSequences: PASequence[];
  /** This hitter's own batting side for the session — decorative use only (which batter's box a report's silhouette stands in), not a switch-hitter tracker. */
  battingSide: "L" | "R" | null;
}

function splitByPitcherHand(rows: TrackmanRow[]): { L: ReportPoint[]; R: ReportPoint[] } {
  const L: ReportPoint[] = [];
  const R: ReportPoint[] = [];
  for (const r of rows) {
    if (r.plateSide === null || r.plateHeight === null) continue;
    const point: ReportPoint = { x: r.plateSide, z: r.plateHeight, pitchType: r.pitchType, pitchCall: r.pitchCall };
    const hand = normalizeHand(r.pitcherThrows);
    if (hand === "L") L.push(point);
    else if (hand === "R") R.push(point);
  }
  return { L, R };
}

/** One player's rows from one session (already filtered to that player+date by the caller, same grouping importTrackmanCsv already does). */
export function buildHitterReportData(rows: TrackmanRow[], playerName: string, sessionDate: Date, opponentLabel: string | null): HitterReportData {
  const totalPitches = rows.length;
  const paGroups = groupByKey(rows, paKey);

  const hits = rows.filter((r) => r.playResult && ["Single", "Double", "Triple", "HomeRun"].includes(r.playResult)).length;
  const xbh = rows.filter((r) => r.playResult && ["Double", "Triple", "HomeRun"].includes(r.playResult)).length;
  const walks = rows.filter((r) => r.korBB === "Walk").length;
  const strikeouts = rows.filter((r) => r.korBB === "Strikeout").length;
  const bip = rows.filter((r) => r.pitchCall === "InPlay").length;
  const evs = rows.filter((r) => r.pitchCall === "InPlay" && r.exitVelocity !== null).map((r) => r.exitVelocity!);

  const swings = rows.filter((r) => isSwing(r.pitchCall));
  const whiffs = swings.filter((r) => isWhiff(r.pitchCall));
  const inZonePitches = rows.filter((r) => isInZone(r.plateSide, r.plateHeight));
  const inZoneSwings = swings.filter((r) => isInZone(r.plateSide, r.plateHeight));
  const outOfZonePitches = rows.filter((r) => !isInZone(r.plateSide, r.plateHeight));
  const chases = swings.filter((r) => !isInZone(r.plateSide, r.plateHeight));
  const strikes = rows.filter((r) => isStrike(r.pitchCall));

  const statLine: HitterReportStatLine = {
    pas: paGroups.size,
    pitches: totalPitches,
    hits,
    xbh,
    walks,
    strikeouts,
    bip,
    maxEv: evs.length > 0 ? round(Math.max(...evs), 1) : null,
    swingPct: pct(swings.length, totalPitches),
    zSwingPct: pct(inZoneSwings.length, inZonePitches.length),
    chasePct: pct(chases.length, outOfZonePitches.length),
    whiffPct: pct(whiffs.length, swings.length),
    strikePct: pct(strikes.length, totalPitches),
    ballPct: pct(totalPitches - strikes.length, totalPitches),
  };

  const spray: SprayPoint[] = rows
    .filter((r) => r.pitchCall === "InPlay" && r.distance !== null && r.bearing !== null)
    .map((r) => ({ bearing: r.bearing!, distance: r.distance!, pitchType: r.pitchType, playResult: r.playResult ?? "Out" }));

  const paSequences: PASequence[] = [...paGroups.entries()]
    .map(([, paRows]) => {
      const sorted = [...paRows].sort((a, b) => (a.pitchOfPA ?? 0) - (b.pitchOfPA ?? 0));
      const last = sorted[sorted.length - 1];
      return {
        inning: last.inning ?? 0,
        paOfInning: last.paOfInning ?? 0,
        resultLabel: paOutcomeLabel(last),
        opponentName: last.pitcherName,
        opponentHand: normalizeHand(last.pitcherThrows),
        pitches: sorted
          .filter((r) => r.plateSide !== null && r.plateHeight !== null)
          .map((r) => ({ x: r.plateSide!, z: r.plateHeight!, pitchType: r.pitchType, pitchCall: r.pitchCall, seq: r.pitchOfPA ?? 0 })),
      };
    })
    .sort((a, b) => a.inning - b.inning || a.paOfInning - b.paOfInning)
    .map((pa, i) => ({ ...pa, paNumber: i + 1 }));

  return {
    playerName,
    sessionDate,
    opponentLabel,
    statLine,
    swingsByHand: splitByPitcherHand(swings),
    whiffsByHand: splitByPitcherHand(whiffs),
    spray,
    paSequences,
    battingSide: normalizeHand(rows.find((r) => r.batterSide)?.batterSide),
  };
}

// ---------- Pitch-type metrics (shared by current/season) ----------

/**
 * The minimal shape computePitchTypeStatlines needs — satisfied directly by
 * TrackmanPitcherRow (this session, in memory) and by a Prisma
 * PitcherPitchEvent row (season to date, from the DB), so the exact same
 * aggregation runs for both and "Current" vs "Season" is apples-to-apples.
 */
export interface PitchMetricRow {
  pitchType: string | null;
  pitchCall: string;
  plateSide: number | null;
  plateHeight: number | null;
  velocity: number | null;
  spinRate: number | null;
  inducedVertBreak: number | null;
  horzBreak: number | null;
  releaseHeight: number | null;
  extension: number | null;
  vaa: number | null;
  tiltDegrees: number | null;
}

export interface PitchTypeStatline {
  pitchType: string;
  pitches: number;
  usagePct: number;
  velocityAvg: number | null;
  spinRateAvg: number | null;
  inducedVertBreakAvg: number | null;
  horzBreakAvg: number | null;
  releaseHeightAvg: number | null;
  extensionAvg: number | null;
  tiltAvg: string | null;
  vaaAvg: number | null;
  zonePct: number | null;
  whiffPct: number | null;
}

/** Per-pitch-type averages over whatever row set is handed in — the caller decides whether that's "this session" or "every session through this date" (season to date). */
export function computePitchTypeStatlines(rows: PitchMetricRow[]): Map<string, PitchTypeStatline> {
  const totalPitches = rows.length;
  const byType = groupByKey(rows, (r) => r.pitchType ?? "Unknown");
  const result = new Map<string, PitchTypeStatline>();

  for (const [pitchType, typeRows] of byType) {
    const swings = typeRows.filter((r) => isSwing(r.pitchCall));
    const whiffs = swings.filter((r) => isWhiff(r.pitchCall));
    const inZone = typeRows.filter((r) => isInZone(r.plateSide, r.plateHeight));
    const tiltValues = typeRows.filter((r) => r.tiltDegrees !== null).map((r) => r.tiltDegrees!);

    result.set(pitchType, {
      pitchType,
      pitches: typeRows.length,
      usagePct: round(typeRows.length / totalPitches),
      velocityAvg: avg(typeRows.filter((r) => r.velocity !== null).map((r) => r.velocity!)),
      spinRateAvg: avg(typeRows.filter((r) => r.spinRate !== null).map((r) => r.spinRate!), 0),
      inducedVertBreakAvg: avg(typeRows.filter((r) => r.inducedVertBreak !== null).map((r) => r.inducedVertBreak!)),
      horzBreakAvg: avg(typeRows.filter((r) => r.horzBreak !== null).map((r) => r.horzBreak!)),
      releaseHeightAvg: avg(typeRows.filter((r) => r.releaseHeight !== null).map((r) => r.releaseHeight!)),
      extensionAvg: avg(typeRows.filter((r) => r.extension !== null).map((r) => r.extension!)),
      tiltAvg: formatTiltDegrees(circularMeanTiltDegrees(tiltValues)),
      vaaAvg: avg(typeRows.filter((r) => r.vaa !== null).map((r) => r.vaa!)),
      zonePct: round(inZone.length / typeRows.length),
      whiffPct: swings.length > 0 ? round(whiffs.length / swings.length) : null,
    });
  }

  return result;
}

// ---------- Pitcher report ----------

export interface PitcherReportStatLine {
  pitches: number;
  kPct: number | null;
  bbPct: number | null;
  fpsPct: number | null;
  a3pPct: number | null;
  looPct: number | null;
  pre2kPct: number | null;
}

export interface PitchTypeComparison {
  pitchType: string;
  current: PitchTypeStatline;
  /** null only if this pitch type somehow has zero season rows despite having current rows — shouldn't happen since current is always a subset of season, but the report renders "-" rather than crash if it ever does (e.g. a gap in historical data). */
  season: PitchTypeStatline | null;
}

export interface PitcherReportData {
  playerName: string;
  sessionDate: Date;
  opponentLabel: string | null;
  statLine: PitcherReportStatLine;
  pitchTypeComparison: PitchTypeComparison[]; // most-thrown-today first
  locationCurrentByPitchType: Record<string, ReportPoint[]>; // both hands combined
  locationSeasonByPitchType: Record<string, ReportPoint[]>;
  whiffsCurrentByHand: { L: ReportPoint[]; R: ReportPoint[] };
  whiffsSeasonByHand: { L: ReportPoint[]; R: ReportPoint[] };
  damageCurrentByHand: { L: ReportPoint[]; R: ReportPoint[] }; // barrels only
  damageSeasonByHand: { L: ReportPoint[]; R: ReportPoint[] };
}

/** The shape a season-to-date query needs to come back as — DB field names (plateX/plateZ) mapped to the same plateSide/plateHeight/pitchCall-as-string shape TrackmanPitcherRow uses, so both current and season rows satisfy the same PitchMetricRow interface. The caller (importTrackman.ts) does this mapping from its Prisma query; this file stays DB-agnostic. */
export interface PitcherSeasonRow {
  pitchType: string | null;
  pitchCall: string;
  plateSide: number;
  plateHeight: number;
  batterSide: string | null;
  velocity: number | null;
  spinRate: number | null;
  inducedVertBreak: number | null;
  horzBreak: number | null;
  releaseHeight: number | null;
  extension: number | null;
  vaa: number | null;
  tiltDegrees: number | null;
  exitVelocity: number | null;
  launchAngle: number | null;
}

interface LocatedPitchRow {
  plateSide: number | null;
  plateHeight: number | null;
  pitchType: string | null;
  pitchCall: string;
  batterSide: string | null;
}

function splitByBatterHand(rows: LocatedPitchRow[]): { L: ReportPoint[]; R: ReportPoint[] } {
  const L: ReportPoint[] = [];
  const R: ReportPoint[] = [];
  for (const r of rows) {
    if (r.plateSide === null || r.plateHeight === null) continue;
    const point: ReportPoint = { x: r.plateSide, z: r.plateHeight, pitchType: r.pitchType, pitchCall: r.pitchCall };
    const hand = normalizeHand(r.batterSide);
    if (hand === "L") L.push(point);
    else if (hand === "R") R.push(point);
  }
  return { L, R };
}

/**
 * A3P: the plate appearance either ended within its first 3 pitches, or —
 * for a PA that went to a 4th pitch — the count entering that 4th pitch
 * (i.e. the result of the first 3) had the pitcher ahead (more strikes than
 * balls). LOO: of the innings this pitcher himself faced the inning's
 * leadoff batter (paOfInning === 1 on one of his own rows — an inning a
 * reliever enters mid-way never counts, since he never faced that inning's
 * leadoff man), the share where that batter was actually retired. Pre 2K
 * O/S %: of the off-speed pitches (everything but Fastball/Sinker/Cutter)
 * thrown while the count was still fewer than 2 strikes, the share that
 * were located in the zone — pitches with no location data are excluded
 * from both the numerator and denominator rather than assumed either way.
 */
export function buildPitcherReportData(
  rows: TrackmanPitcherRow[],
  seasonRows: PitcherSeasonRow[],
  playerName: string,
  sessionDate: Date,
  opponentLabel: string | null
): PitcherReportData {
  const totalPitches = rows.length;
  const paGroups = groupByKey(rows, paKey);
  const totalPAs = paGroups.size;

  const strikeouts = rows.filter((r) => r.korBB === "Strikeout").length;
  const walks = rows.filter((r) => r.korBB === "Walk").length;

  let firstPitchStrikes = 0;
  let a3pSatisfied = 0;
  let leadoffPAs = 0;
  let leadoffOuts = 0;

  for (const paRows of paGroups.values()) {
    const sorted = [...paRows].sort((a, b) => (a.pitchOfPA ?? 0) - (b.pitchOfPA ?? 0));

    const first = sorted.find((r) => r.pitchOfPA === 1);
    if (first && isStrike(first.pitchCall)) firstPitchStrikes++;

    const maxPitch = Math.max(...sorted.map((r) => r.pitchOfPA ?? 0));
    if (maxPitch <= 3) {
      a3pSatisfied++;
    } else {
      const fourth = sorted.find((r) => r.pitchOfPA === 4);
      if (fourth && fourth.strikes !== null && fourth.balls !== null && fourth.strikes > fourth.balls) {
        a3pSatisfied++;
      }
    }

    if (sorted.some((r) => r.paOfInning === 1)) {
      leadoffPAs++;
      const last = sorted[sorted.length - 1];
      const retired = last.korBB === "Strikeout" || last.playResult === "Out" || last.playResult === "Sacrifice";
      if (retired) leadoffOuts++;
    }
  }

  const pre2kOffSpeedLocated = rows.filter(
    (r) => r.strikes !== null && r.strikes < 2 && isOffSpeed(r.pitchType) && r.plateSide !== null && r.plateHeight !== null
  );
  const pre2kOffSpeedInZone = pre2kOffSpeedLocated.filter((r) => isInZone(r.plateSide, r.plateHeight));

  const statLine: PitcherReportStatLine = {
    pitches: totalPitches,
    kPct: pct(strikeouts, totalPAs),
    bbPct: pct(walks, totalPAs),
    fpsPct: pct(firstPitchStrikes, totalPAs),
    a3pPct: pct(a3pSatisfied, totalPAs),
    looPct: pct(leadoffOuts, leadoffPAs),
    pre2kPct: pct(pre2kOffSpeedInZone.length, pre2kOffSpeedLocated.length),
  };

  const locatedRows = rows.filter((r) => r.plateSide !== null && r.plateHeight !== null);
  const byPitchType = groupByKey(locatedRows, (r) => r.pitchType ?? "Unknown");
  // Today's repertoire only — a pitch type in this pitcher's season data that
  // wasn't thrown today doesn't get a row; this is a report about today's
  // outing with season context layered in, not a full repertoire inventory.
  // Always in the coach's standard order (comparePitchTypeOrder), not by
  // how often each was thrown.
  const todaysPitchTypes = [...byPitchType.keys()].sort(comparePitchTypeOrder);

  const currentStatlines = computePitchTypeStatlines(rows);
  const seasonStatlines = computePitchTypeStatlines(seasonRows);
  const pitchTypeComparison: PitchTypeComparison[] = todaysPitchTypes.map((pitchType) => ({
    pitchType,
    current: currentStatlines.get(pitchType)!,
    season: seasonStatlines.get(pitchType) ?? null,
  }));

  const locationCurrentByPitchType: Record<string, ReportPoint[]> = {};
  const locationSeasonByPitchType: Record<string, ReportPoint[]> = {};
  for (const type of todaysPitchTypes) {
    locationCurrentByPitchType[type] = byPitchType
      .get(type)!
      .map((r) => ({ x: r.plateSide!, z: r.plateHeight!, pitchType: r.pitchType, pitchCall: r.pitchCall }));
    locationSeasonByPitchType[type] = seasonRows
      .filter((r) => (r.pitchType ?? "Unknown") === type)
      .map((r) => ({ x: r.plateSide, z: r.plateHeight, pitchType: r.pitchType, pitchCall: r.pitchCall }));
  }

  const whiffRowsCurrent = locatedRows.filter((r) => isWhiff(r.pitchCall));
  const barrelRowsCurrent = locatedRows.filter((r) => r.pitchCall === "InPlay" && isBarrel(r.exitVelocity, r.launchAngle));
  const whiffRowsSeason = seasonRows.filter((r) => isWhiff(r.pitchCall));
  const barrelRowsSeason = seasonRows.filter((r) => r.pitchCall === "InPlay" && isBarrel(r.exitVelocity, r.launchAngle));

  return {
    playerName,
    sessionDate,
    opponentLabel,
    statLine,
    pitchTypeComparison,
    locationCurrentByPitchType,
    locationSeasonByPitchType,
    whiffsCurrentByHand: splitByBatterHand(whiffRowsCurrent),
    whiffsSeasonByHand: splitByBatterHand(whiffRowsSeason),
    damageCurrentByHand: splitByBatterHand(barrelRowsCurrent),
    damageSeasonByHand: splitByBatterHand(barrelRowsSeason),
  };
}
