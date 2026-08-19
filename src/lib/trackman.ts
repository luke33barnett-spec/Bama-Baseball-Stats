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
}

function num(raw: string | undefined): number | null {
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

export function parseTrackmanRow(record: Record<string, string>): TrackmanRow | null {
  if (record["batterteam"] !== OUR_TEAM_CODE) return null;

  const date = record["date"];
  const batterId = record["batterid"];
  const batterName = record["batter"];
  const pitchCall = record["pitchcall"];
  if (!date || !batterId || !batterName || !pitchCall) return null;

  const taggedType = record["taggedpitchtype"];
  const pitchType = taggedType && taggedType !== "Undefined" ? taggedType : record["autopitchtype"] || null;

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
  };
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

/** Aggregates one player's pitches from a single session (date) into the rollup tables. */
export function aggregateSession(rows: TrackmanRow[]): SessionAggregate {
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
