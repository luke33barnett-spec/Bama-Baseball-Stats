/**
 * Parsing + stat logic for a Trackman v3 pitch-by-pitch CSV export. Every
 * row is one pitch, both teams mixed together, so the whole hitter data
 * model (pitch rates, exit data, bat tracking, pitch events / heat maps)
 * gets derived from this one file rather than uploaded separately.
 */

// Trackman's team code for our roster, as it appears in BatterTeam/PitcherTeam.
// Change here if a future export uses a different code.
export const OUR_TEAM_CODE = "ALA_CRI";

// Approximate strike zone in feet (PlateLocSide/PlateLocHeight convention).
// Fixed, not adjusted per batter height — good enough for chase/zone rates
// until real per-batter zones are available.
const ZONE_SIDE = 0.83;
const ZONE_BOTTOM = 1.5;
const ZONE_TOP = 3.5;

const SWING_CALLS = new Set(["StrikeSwinging", "FoulBall", "FoulBallFieldable", "FoulBallNotFieldable", "InPlay"]);
const WHIFF_CALLS = new Set(["StrikeSwinging"]);

// Trackman's own two pitch-type sources disagree on casing for the same
// pitch — TaggedPitchType (a coach's manual tag) tends to read "Changeup",
// while AutoPitchType (the auto-classifier) tends to read "ChangeUp" — and
// different exports have shown other casing/spacing drift too (e.g.
// "Curve Ball"). Left as-is, that shows up as two separate entries
// anywhere pitch type is grouped or filtered (the heat map's pitch-type
// chips, the Pitch Metrics table). Keyed by a case/punctuation-insensitive
// form of each known pitch type, mapped to one canonical display spelling.
const PITCH_TYPE_CANONICAL: Record<string, string> = {
  fastball: "Fastball",
  sinker: "Sinker",
  cutter: "Cutter",
  slider: "Slider",
  sweeper: "Sweeper",
  curveball: "Curveball",
  slurve: "Slurve",
  screwball: "Screwball",
  changeup: "Changeup",
  splitter: "Splitter",
  forkball: "Forkball",
  knuckleball: "Knuckleball",
  knucklecurve: "Knuckle Curve",
  other: "Other",
};

function normalizeKey(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/** Folds known case/punctuation variants of the same pitch type to one canonical spelling; unrecognized values pass through trimmed but otherwise unchanged. */
export function normalizePitchType(raw: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  return PITCH_TYPE_CANONICAL[normalizeKey(trimmed)] ?? trimmed;
}

/** Normalizes Trackman's "Left"/"Right" (or "L"/"R") to a single letter for filtering. */
export function normalizeHand(raw: string | null | undefined): "L" | "R" | null {
  if (!raw) return null;
  const c = raw.trim().toUpperCase();
  if (c.startsWith("L")) return "L";
  if (c.startsWith("R")) return "R";
  return null;
}

/**
 * Trackman exports spin-axis Tilt as a clock-face string ("1:15", "10:30"),
 * not a plain number — confirmed directly from a real export, not assumed.
 * Averaging it needs a circular mean (12:00 and 11:55 are 5 minutes apart,
 * not 715 minutes), so it's carried as degrees (12:00 = 0°, clockwise)
 * through storage/aggregation and only formatted back to clock notation for
 * display.
 */
export function parseTiltToDegrees(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const match = raw.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const hour = Number(match[1]) % 12;
  const minute = Number(match[2]);
  if (!Number.isFinite(hour) || !Number.isFinite(minute) || minute < 0 || minute > 59) return null;
  return (hour + minute / 60) * 30; // 360deg / 12h
}

/** Circular mean of one or more tilt angles (degrees, 12:00 = 0deg) — the vector-sum method, immune to the 360/0 wraparound a plain average would get wrong. */
export function circularMeanTiltDegrees(degreesList: number[]): number | null {
  const values = degreesList.filter((d) => Number.isFinite(d));
  if (values.length === 0) return null;
  const sumSin = values.reduce((s, d) => s + Math.sin((d * Math.PI) / 180), 0);
  const sumCos = values.reduce((s, d) => s + Math.cos((d * Math.PI) / 180), 0);
  const meanRad = Math.atan2(sumSin / values.length, sumCos / values.length);
  const meanDeg = (meanRad * 180) / Math.PI;
  return meanDeg < 0 ? meanDeg + 360 : meanDeg;
}

/** Degrees (12:00 = 0deg) back to a clock-face display string, e.g. 45 -> "1:30". */
export function formatTiltDegrees(degrees: number | null): string | null {
  if (degrees === null) return null;
  const totalMinutes = Math.round((degrees / 30) * 60) % 720;
  const normalized = totalMinutes < 0 ? totalMinutes + 720 : totalMinutes;
  const hour = Math.floor(normalized / 60) || 12;
  const minute = normalized % 60;
  return `${hour}:${String(minute).padStart(2, "0")}`;
}

export interface TrackmanRow {
  date: string;
  batterId: string;
  batterName: string; // "Last, First"
  pitchType: string | null;
  pitchCall: string;
  playResult: string | null;
  plateSide: number | null;
  plateHeight: number | null;
  exitVelocity: number | null;
  launchAngle: number | null;
  batSpeed: number | null;
  attackAngle: number | null;
  horizontalAttackAngle: number | null;
  pitcherThrows: string | null; // "Left" / "Right" — the opposing pitcher's handedness
  pitcherTeam: string; // opposing team code, or OUR_TEAM_CODE on an intrasquad row
  pitcherName: string | null; // "Last, First" — the opposing pitcher faced this pitch
  korBB: string | null; // "Strikeout" / "Walk", set only on the pitch that ended the PA that way
  taggedHitType: string | null; // "GroundBall" / "FlyBall" / "LineDrive" / "Popup", set only on a ball in play
  balls: number | null; // count entering this pitch
  strikes: number | null; // count entering this pitch
  pitchOfPA: number | null;
  paOfInning: number | null;
  inning: number | null;
  topBottom: string | null; // "Top" / "Bottom"
  outs: number | null; // outs entering this pitch
  distance: number | null; // batted-ball carry distance, feet
  bearing: number | null; // batted-ball spray angle, degrees (0 = straight to center)
}

function num(raw: string | undefined): number | null {
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

/** A plate appearance's identity within one session: unique per inning/half-inning/PA-of-inning, stable across every pitch in that PA regardless of pitcher. */
export function paKey(row: { inning: number | null; topBottom: string | null; paOfInning: number | null }): string {
  return `${row.inning ?? "?"}-${row.topBottom ?? "?"}-${row.paOfInning ?? "?"}`;
}

/**
 * Trackman names a real batter/pitcher "Last, First" — a row whose name
 * field doesn't look like that isn't a real plate appearance at all. Seen
 * in practice from a hand-"cleaned" export: a title or section-header row
 * ("FALL STATS", "ALABAMA BASEBALL") with BatterTeam/PitcherTeam still
 * reading our own team code, which used to sail through every other check
 * here and create a bogus player for it. Rejected at parse time, the same
 * as any other row missing a required field below.
 */
function looksLikeTrackmanName(raw: string): boolean {
  const commaIdx = raw.indexOf(",");
  if (commaIdx <= 0) return false;
  const last = raw.slice(0, commaIdx);
  const first = raw.slice(commaIdx + 1);
  return /[a-zA-Z]/.test(last) && /[a-zA-Z]/.test(first);
}

export function parseTrackmanRow(record: Record<string, string>): TrackmanRow | null {
  if (record["batterteam"] !== OUR_TEAM_CODE) return null;

  const date = record["date"];
  const batterId = record["batterid"];
  const batterName = record["batter"];
  const pitchCall = record["pitchcall"];
  if (!date || !batterId || !batterName || !pitchCall || !looksLikeTrackmanName(batterName)) return null;

  const taggedType = record["taggedpitchtype"];
  const pitchType = normalizePitchType(taggedType && taggedType !== "Undefined" ? taggedType : record["autopitchtype"] || null);

  return {
    date,
    batterId,
    batterName,
    pitchType,
    pitchCall,
    playResult: record["playresult"] && record["playresult"] !== "Undefined" ? record["playresult"] : null,
    plateSide: num(record["platelocside"]),
    plateHeight: num(record["platelocheight"]),
    exitVelocity: num(record["exitspeed"]),
    launchAngle: num(record["angle"]),
    batSpeed: num(record["batspeed"]),
    attackAngle: num(record["verticalattackangle"]),
    horizontalAttackAngle: num(record["horizontalattackangle"]),
    pitcherThrows: record["pitcherthrows"] || null,
    pitcherTeam: record["pitcherteam"] || OUR_TEAM_CODE,
    pitcherName: record["pitcher"] || null,
    korBB: record["korbb"] && record["korbb"] !== "Undefined" ? record["korbb"] : null,
    taggedHitType: record["taggedhittype"] && record["taggedhittype"] !== "Undefined" ? record["taggedhittype"] : null,
    balls: num(record["balls"]),
    strikes: num(record["strikes"]),
    pitchOfPA: num(record["pitchofpa"]),
    paOfInning: num(record["paofinning"]),
    inning: num(record["inning"]),
    topBottom: record["top/bottom"] || null,
    outs: num(record["outs"]),
    distance: num(record["distance"]),
    bearing: num(record["bearing"]),
  };
}

/**
 * "INTRASQUAD" when every batter/pitcher team code seen in a session's rows
 * is our own (a fall scrimmage, Bama facing Bama); otherwise "GAME VS
 * <CODE>" naming the opposing team code as Trackman exports it (e.g.
 * FLA_GAT, OLE_REB) — not translated to a full team name, since there's no
 * lookup table for that mapping.
 */
export function deriveOpponentLabel(teamCodes: string[]): string {
  const opposing = new Set(teamCodes.filter((t) => t && t !== OUR_TEAM_CODE));
  if (opposing.size === 0) return "INTRASQUAD";
  return `GAME VS ${[...opposing].sort().join("/")}`;
}

export function isSwing(pitchCall: string): boolean {
  return SWING_CALLS.has(pitchCall);
}

export function isWhiff(pitchCall: string): boolean {
  return WHIFF_CALLS.has(pitchCall);
}

export function isInZone(side: number | null, height: number | null): boolean {
  if (side === null || height === null) return false;
  return Math.abs(side) <= ZONE_SIDE && height >= ZONE_BOTTOM && height <= ZONE_TOP;
}

/**
 * Simplified stand-in for Statcast's barrel classification, which uses a
 * sliding exit-velocity/launch-angle matrix. This uses a fixed high-EV,
 * line-drive-to-flyball window instead — a reasonable "great contact"
 * signal for a coach, not a reproduction of the official definition.
 */
export function isBarrel(exitVelocity: number | null, launchAngle: number | null): boolean {
  if (exitVelocity === null || launchAngle === null) return false;
  return exitVelocity >= 98 && launchAngle >= 8 && launchAngle <= 32;
}

export function totalBasesFor(playResult: string | null): number | null {
  switch (playResult) {
    case "Single":
      return 1;
    case "Double":
      return 2;
    case "Triple":
      return 3;
    case "HomeRun":
      return 4;
    case "Out":
    case "Error":
    case "Sacrifice":
    case "FieldersChoice":
      return 0;
    default:
      return null;
  }
}

function round(n: number, digits = 3): number {
  const factor = 10 ** digits;
  return Math.round(n * factor) / factor;
}

function avg(values: number[], digits = 1): number | null {
  if (values.length === 0) return null;
  return round(values.reduce((a, b) => a + b, 0) / values.length, digits);
}

function percentile(values: number[], p: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.floor(p * sorted.length));
  return sorted[idx];
}

export interface PitchRatesAgg {
  swingPct: number;
  missPct: number | null;
  contactPct: number | null;
  chasePct: number | null;
  inZoneWhiffPct: number | null;
}

export interface ExitDataAgg {
  exitVelocityAvg: number;
  exitVelocity90th: number;
  maxExitVelocity: number;
  launchAngleAvg: number | null;
  hardHitPct: number;
  barrelPct: number;
}

export interface BatTrackingAgg {
  batSpeed: number;
  batAttackAngle: number | null;
  batImpactAngle: number | null;
}

export interface SessionAggregate {
  pitchRates: PitchRatesAgg | null;
  exitData: ExitDataAgg | null;
  batTracking: BatTrackingAgg | null;
}

/** The subset of TrackmanRow's fields aggregateSession actually reads — narrow enough that season-wide PitchEvent rows (mapped through a small adapter) satisfy it too, for a true pitch-weighted season Pitch Rates/Exit Data rollup. */
export interface AggregatableRow {
  pitchCall: string;
  plateSide: number | null;
  plateHeight: number | null;
  exitVelocity: number | null;
  launchAngle: number | null;
  batSpeed: number | null;
  attackAngle: number | null;
  horizontalAttackAngle: number | null;
}

/** Aggregates one player's pitches from a single session (date), or (via the AggregatableRow adapter) an entire season, into the rollup shape. */
export function aggregateSession(rows: AggregatableRow[]): SessionAggregate {
  const totalPitches = rows.length;

  const pitchRates: PitchRatesAgg | null =
    totalPitches > 0
      ? (() => {
          const swings = rows.filter((r) => isSwing(r.pitchCall));
          const whiffs = swings.filter((r) => isWhiff(r.pitchCall));
          const outOfZone = rows.filter((r) => !isInZone(r.plateSide, r.plateHeight));
          const chases = swings.filter((r) => !isInZone(r.plateSide, r.plateHeight));
          const inZoneSwings = swings.filter((r) => isInZone(r.plateSide, r.plateHeight));
          const inZoneWhiffs = whiffs.filter((r) => isInZone(r.plateSide, r.plateHeight));

          return {
            swingPct: round(swings.length / totalPitches),
            missPct: swings.length > 0 ? round(whiffs.length / swings.length) : null,
            contactPct: swings.length > 0 ? round((swings.length - whiffs.length) / swings.length) : null,
            chasePct: outOfZone.length > 0 ? round(chases.length / outOfZone.length) : null,
            inZoneWhiffPct: inZoneSwings.length > 0 ? round(inZoneWhiffs.length / inZoneSwings.length) : null,
          };
        })()
      : null;

  const battedBalls = rows.filter((r) => r.pitchCall === "InPlay" && r.exitVelocity !== null);
  const exitData: ExitDataAgg | null =
    battedBalls.length > 0
      ? {
          exitVelocityAvg: avg(battedBalls.map((r) => r.exitVelocity!))!,
          exitVelocity90th: round(percentile(battedBalls.map((r) => r.exitVelocity!), 0.9), 1),
          maxExitVelocity: round(Math.max(...battedBalls.map((r) => r.exitVelocity!)), 1),
          launchAngleAvg: avg(battedBalls.filter((r) => r.launchAngle !== null).map((r) => r.launchAngle!)),
          hardHitPct: round(battedBalls.filter((r) => r.exitVelocity! >= 95).length / battedBalls.length),
          barrelPct: round(battedBalls.filter((r) => isBarrel(r.exitVelocity, r.launchAngle)).length / battedBalls.length),
        }
      : null;

  const swingsWithBatSpeed = rows.filter((r) => r.batSpeed !== null);
  const batTracking: BatTrackingAgg | null =
    swingsWithBatSpeed.length > 0
      ? {
          batSpeed: avg(swingsWithBatSpeed.map((r) => r.batSpeed!))!,
          batAttackAngle: avg(swingsWithBatSpeed.filter((r) => r.attackAngle !== null).map((r) => r.attackAngle!)),
          // Trackman doesn't export a distinct "impact angle"; horizontal
          // attack angle (bat path direction) is the closest analog.
          batImpactAngle: avg(
            swingsWithBatSpeed.filter((r) => r.horizontalAttackAngle !== null).map((r) => r.horizontalAttackAngle!)
          ),
        }
      : null;

  return { pitchRates, exitData, batTracking };
}

export interface TrackmanPitcherRow {
  date: string;
  pitcherId: string;
  pitcherName: string; // "Last, First"
  pitchType: string | null;
  pitchCall: string;
  playResult: string | null;
  plateSide: number | null;
  plateHeight: number | null;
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
  batterTeam: string; // opposing team code, or OUR_TEAM_CODE on an intrasquad row
  korBB: string | null; // "Strikeout" / "Walk", set only on the pitch that ended the PA that way
  balls: number | null; // count entering this pitch
  strikes: number | null; // count entering this pitch
  pitchOfPA: number | null;
  paOfInning: number | null;
  inning: number | null;
  topBottom: string | null; // "Top" / "Bottom"
  outs: number | null; // outs entering this pitch
}

export function parseTrackmanPitcherRow(record: Record<string, string>): TrackmanPitcherRow | null {
  if (record["pitcherteam"] !== OUR_TEAM_CODE) return null;

  const date = record["date"];
  const pitcherId = record["pitcherid"];
  const pitcherName = record["pitcher"];
  const pitchCall = record["pitchcall"];
  if (!date || !pitcherId || !pitcherName || !pitchCall || !looksLikeTrackmanName(pitcherName)) return null;

  const taggedType = record["taggedpitchtype"];
  const pitchType = normalizePitchType(taggedType && taggedType !== "Undefined" ? taggedType : record["autopitchtype"] || null);

  return {
    date,
    pitcherId,
    pitcherName,
    pitchType,
    pitchCall,
    playResult: record["playresult"] && record["playresult"] !== "Undefined" ? record["playresult"] : null,
    plateSide: num(record["platelocside"]),
    plateHeight: num(record["platelocheight"]),
    batterSide: record["batterside"] || null,
    velocity: num(record["relspeed"]),
    spinRate: num(record["spinrate"]),
    inducedVertBreak: num(record["inducedvertbreak"]),
    horzBreak: num(record["horzbreak"]),
    releaseHeight: num(record["relheight"]),
    extension: num(record["extension"]),
    vaa: num(record["vertapprangle"]),
    tiltDegrees: parseTiltToDegrees(record["tilt"]),
    exitVelocity: num(record["exitspeed"]),
    launchAngle: num(record["angle"]),
    batterTeam: record["batterteam"] || OUR_TEAM_CODE,
    korBB: record["korbb"] && record["korbb"] !== "Undefined" ? record["korbb"] : null,
    balls: num(record["balls"]),
    strikes: num(record["strikes"]),
    pitchOfPA: num(record["pitchofpa"]),
    paOfInning: num(record["paofinning"]),
    inning: num(record["inning"]),
    topBottom: record["top/bottom"] || null,
    outs: num(record["outs"]),
  };
}

export function isStrike(pitchCall: string): boolean {
  return pitchCall !== "BallCalled" && pitchCall !== "HitByPitch";
}

export interface PitchTypeMetrics {
  pitchType: string;
  usagePct: number;
  velocityAvg: number | null;
  spinRateAvg: number | null;
  inducedVertBreakAvg: number | null;
  horzBreakAvg: number | null;
  releaseHeightAvg: number | null;
  extensionAvg: number | null;
  vaaAvg: number | null;
  zonePct: number | null;
  whiffPct: number | null;
}

/** Splits one pitcher's outing into per-pitch-type rows, matching a Trackman post-game "Pitch Metrics" table. */
export function aggregatePitcherSession(rows: TrackmanPitcherRow[]): PitchTypeMetrics[] {
  const totalPitches = rows.length;
  if (totalPitches === 0) return [];

  const byType = new Map<string, TrackmanPitcherRow[]>();
  for (const row of rows) {
    const type = row.pitchType ?? "Unknown";
    if (!byType.has(type)) byType.set(type, []);
    byType.get(type)!.push(row);
  }

  return [...byType.entries()].map(([pitchType, typeRows]) => {
    const swings = typeRows.filter((r) => isSwing(r.pitchCall));
    const whiffs = swings.filter((r) => isWhiff(r.pitchCall));
    const inZone = typeRows.filter((r) => isInZone(r.plateSide, r.plateHeight));

    return {
      pitchType,
      usagePct: round(typeRows.length / totalPitches),
      velocityAvg: avg(typeRows.filter((r) => r.velocity !== null).map((r) => r.velocity!)),
      spinRateAvg: avg(typeRows.filter((r) => r.spinRate !== null).map((r) => r.spinRate!), 0),
      inducedVertBreakAvg: avg(typeRows.filter((r) => r.inducedVertBreak !== null).map((r) => r.inducedVertBreak!)),
      horzBreakAvg: avg(typeRows.filter((r) => r.horzBreak !== null).map((r) => r.horzBreak!)),
      releaseHeightAvg: avg(typeRows.filter((r) => r.releaseHeight !== null).map((r) => r.releaseHeight!)),
      extensionAvg: avg(typeRows.filter((r) => r.extension !== null).map((r) => r.extension!)),
      vaaAvg: avg(typeRows.filter((r) => r.vaa !== null).map((r) => r.vaa!)),
      zonePct: round(inZone.length / typeRows.length),
      whiffPct: swings.length > 0 ? round(whiffs.length / swings.length) : null,
    };
  });
}

