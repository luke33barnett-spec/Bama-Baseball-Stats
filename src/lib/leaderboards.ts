import { FallStatEntry, HitterBatTracking, PitchEvent, PitchingGameEntry } from "@/generated/prisma/client";
import { groupBy } from "@/components/profile/shared";
import {
  aggregateFallStatTotals,
  aggregatePlateDisciplineTotals,
  computeExPct,
  computePlateDisciplineRates,
  computeRates,
} from "@/lib/fallStats";
import { aggregatePitchingTotals, computeManualPitchingRates, outsToInnings } from "@/lib/pitchingStats";
import { aggregateSession } from "@/lib/trackman";

/**
 * Qualifying minimums, gating only the *rate* columns on each table (per
 * admin's confirmed design: counting stats always show, rate stats blank
 * below the threshold rather than guess at a meaningful rate from a tiny
 * sample). All adjustable in one place.
 */
export const MIN_OUTS_FOR_PITCHING_RATES = 9; // 3.0 IP
export const MIN_PA_FOR_HITTING_RATES = 10;
export const MIN_EX_OPP_FOR_EXPCT = 5;
export const MIN_PITCHES_FOR_PLATE_DISCIPLINE = 30; // hand-charted "Total Pitches"
export const MIN_PITCHES_FOR_TM_PITCH_RATES = 50; // raw PitchEvent rows seen
export const MIN_BATTED_BALLS_FOR_EXIT_DATA = 10;
export const MIN_SESSIONS_FOR_BAT_TRACKING = 3;

export interface LeaderboardColumn {
  key: string;
  label: string;
}

export interface LeaderboardCell {
  display: string;
  sortValue: number | null;
}

export interface LeaderboardRow {
  id: string;
  name: string;
  cells: Record<string, LeaderboardCell>;
}

type MinimalPlayer = { id: string; firstName: string; lastName: string };

function cell(value: number | null, digits = 0): LeaderboardCell {
  return { display: value === null ? "-" : value.toFixed(digits), sortValue: value };
}

function pctCell(value: number | null): LeaderboardCell {
  return { display: value === null ? "-" : `${Math.round(value * 100)}%`, sortValue: value };
}

function intCell(value: number): LeaderboardCell {
  return { display: String(value), sortValue: value };
}

/** Sorts by raw outs, not the formatted IP string — "6.2 IP" (20 outs) must outrank "7.0 IP" (21 outs)... comparing the decimal display text instead would get this backwards. */
function ipCell(outs: number): LeaderboardCell {
  return { display: outsToInnings(outs).toFixed(1), sortValue: outs };
}

function playerName(p: MinimalPlayer): string {
  return `${p.firstName} ${p.lastName}`;
}

// ---------------------------------------------------------------------------
// Pitching — Fall Stats
// ---------------------------------------------------------------------------

export const PITCHING_LEADERBOARD_COLUMNS: LeaderboardColumn[] = [
  { key: "ip", label: "IP" },
  { key: "h", label: "H" },
  { key: "doubles", label: "2B" },
  { key: "triples", label: "3B" },
  { key: "hr", label: "HR" },
  { key: "r", label: "R" },
  { key: "er", label: "ER" },
  { key: "bb", label: "BB" },
  { key: "k", label: "K" },
  { key: "hbp", label: "HBP" },
  { key: "sb", label: "SB" },
  { key: "cs", label: "CS" },
  { key: "era", label: "ERA" },
  { key: "whip", label: "WHIP" },
  { key: "kbb", label: "K/BB" },
];

export function buildPitchingLeaderboardRows(players: MinimalPlayer[], entries: PitchingGameEntry[]): LeaderboardRow[] {
  const byPlayer = groupBy(entries, (e) => e.playerId);
  const rows: LeaderboardRow[] = [];

  for (const group of byPlayer) {
    const player = players.find((p) => p.id === group[0].playerId);
    if (!player) continue;

    const totals = aggregatePitchingTotals(group);
    const qualifies = totals.outs >= MIN_OUTS_FOR_PITCHING_RATES;
    const rates = computeManualPitchingRates(totals.outs, totals.hits, totals.walks, totals.earnedRuns);
    const kbb = totals.walks > 0 ? totals.strikeouts / totals.walks : null;

    rows.push({
      id: player.id,
      name: playerName(player),
      cells: {
        ip: ipCell(totals.outs),
        h: intCell(totals.hits),
        doubles: intCell(totals.doublesAllowed),
        triples: intCell(totals.triplesAllowed),
        hr: intCell(totals.homeRunsAllowed),
        r: intCell(totals.runs),
        er: intCell(totals.earnedRuns),
        bb: intCell(totals.walks),
        k: intCell(totals.strikeouts),
        hbp: intCell(totals.hitBatters),
        sb: intCell(totals.stolenBasesAllowed),
        cs: intCell(totals.caughtStealing),
        era: qualifies ? cell(rates.era, 2) : cell(null),
        whip: qualifies ? cell(rates.whip, 2) : cell(null),
        kbb: qualifies ? cell(kbb, 2) : cell(null),
      },
    });
  }

  return rows;
}

// ---------------------------------------------------------------------------
// Hitting — Fall Stats
// ---------------------------------------------------------------------------

export const HITTING_FALL_STATS_COLUMNS: LeaderboardColumn[] = [
  { key: "pa", label: "PA" },
  { key: "ab", label: "AB" },
  { key: "r", label: "R" },
  { key: "h", label: "H" },
  { key: "doubles", label: "2B" },
  { key: "triples", label: "3B" },
  { key: "hr", label: "HR" },
  { key: "rbi", label: "RBI" },
  { key: "bb", label: "BB" },
  { key: "so", label: "SO" },
  { key: "sb", label: "SB" },
  { key: "cs", label: "CS" },
  { key: "po", label: "PO" },
  { key: "hbp", label: "HBP" },
  { key: "sac", label: "SAC" },
  { key: "ex", label: "EX" },
  { key: "exOpp", label: "EX OPP" },
  { key: "exPct", label: "EX%" },
  { key: "avg", label: "AVG" },
  { key: "obp", label: "OBP" },
  { key: "slg", label: "SLG" },
  { key: "ops", label: "OPS" },
  { key: "kPct", label: "K%" },
  { key: "bbPct", label: "BB%" },
];

export function buildHittingFallStatsLeaderboardRows(players: MinimalPlayer[], entries: FallStatEntry[]): LeaderboardRow[] {
  const byPlayer = groupBy(entries, (e) => e.playerId);
  const rows: LeaderboardRow[] = [];

  for (const group of byPlayer) {
    const player = players.find((p) => p.id === group[0].playerId);
    if (!player) continue;

    const totals = aggregateFallStatTotals(group);
    const qualifies = totals.pa >= MIN_PA_FOR_HITTING_RATES;
    const rates = computeRates(totals);
    const exPct = totals.exOpp >= MIN_EX_OPP_FOR_EXPCT ? computeExPct(totals.ex, totals.exOpp) : null;

    rows.push({
      id: player.id,
      name: playerName(player),
      cells: {
        pa: intCell(totals.pa),
        ab: intCell(totals.ab),
        r: intCell(totals.r),
        h: intCell(totals.h),
        doubles: intCell(totals.doubles),
        triples: intCell(totals.triples),
        hr: intCell(totals.hr),
        rbi: intCell(totals.rbi),
        bb: intCell(totals.bb),
        so: intCell(totals.so),
        sb: intCell(totals.sb),
        cs: intCell(totals.cs),
        po: intCell(totals.po),
        hbp: intCell(totals.hbp),
        sac: intCell(totals.sac),
        ex: intCell(totals.ex),
        exOpp: intCell(totals.exOpp),
        exPct: pctCell(exPct),
        avg: qualifies ? cell(rates.avg, 3) : cell(null),
        obp: qualifies ? cell(rates.obp, 3) : cell(null),
        slg: qualifies ? cell(rates.slg, 3) : cell(null),
        ops: qualifies ? cell(rates.ops, 3) : cell(null),
        kPct: qualifies ? pctCell(rates.kPct) : pctCell(null),
        bbPct: qualifies ? pctCell(rates.bbPct) : pctCell(null),
      },
    });
  }

  return rows;
}

// ---------------------------------------------------------------------------
// Plate Discipline (hand-tracked) + Pitch Rates (Trackman) combined
// ---------------------------------------------------------------------------

export const PLATE_DISCIPLINE_PITCH_RATES_COLUMNS: LeaderboardColumn[] = [
  { key: "pa", label: "PA" },
  { key: "handPitches", label: "Pitches (Hand)" },
  { key: "chaseRateHand", label: "Chase Rate (Hand)" },
  { key: "movedOnRateHand", label: "Moved On % (Hand)" },
  { key: "overallZonePctHand", label: "Zone % (Hand)" },
  { key: "qab", label: "QAB" },
  { key: "qabPct", label: "QAB%" },
  { key: "tmPitches", label: "Pitches (TM)" },
  { key: "swingPctTm", label: "Swing % (TM)" },
  { key: "missPctTm", label: "Miss % (TM)" },
  { key: "contactPctTm", label: "Contact % (TM)" },
  { key: "chasePctTm", label: "Chase % (TM)" },
  { key: "inZoneWhiffPctTm", label: "In-Zone Whiff % (TM)" },
];

export function buildPlateDisciplinePitchRatesLeaderboardRows(
  players: MinimalPlayer[],
  fallStats: FallStatEntry[],
  pitchEvents: PitchEvent[]
): LeaderboardRow[] {
  const fallStatsByPlayer = groupBy(fallStats, (e) => e.playerId);
  const pitchEventsByPlayer = groupBy(
    pitchEvents.filter((e) => e.pitchCall !== null),
    (e) => e.playerId
  );

  const playerIds = new Set([...fallStatsByPlayer.map((g) => g[0].playerId), ...pitchEventsByPlayer.map((g) => g[0].playerId)]);
  const rows: LeaderboardRow[] = [];

  for (const playerId of playerIds) {
    const player = players.find((p) => p.id === playerId);
    if (!player) continue;

    const fallGroup = fallStatsByPlayer.find((g) => g[0].playerId === playerId) ?? [];
    const totals = aggregateFallStatTotals(fallGroup);
    const plateDisciplineTotals = aggregatePlateDisciplineTotals(fallGroup);
    const plateDiscipline = computePlateDisciplineRates({ ...plateDisciplineTotals, pa: totals.pa });
    const handQualifies = (plateDisciplineTotals.totalPitches ?? 0) >= MIN_PITCHES_FOR_PLATE_DISCIPLINE;
    const paQualifies = totals.pa >= MIN_PA_FOR_HITTING_RATES;

    const pitchEventGroup = pitchEventsByPlayer.find((g) => g[0].playerId === playerId) ?? [];
    const seasonAgg = aggregateSession(
      pitchEventGroup.map((e) => ({
        pitchCall: e.pitchCall!,
        plateSide: e.plateX,
        plateHeight: e.plateZ,
        exitVelocity: e.exitVelocity,
        launchAngle: e.launchAngle,
        batSpeed: null,
        attackAngle: null,
        horizontalAttackAngle: null,
      }))
    );
    const tmQualifies = pitchEventGroup.length >= MIN_PITCHES_FOR_TM_PITCH_RATES;
    const pitchRates = seasonAgg.pitchRates;

    rows.push({
      id: player.id,
      name: playerName(player),
      cells: {
        pa: intCell(totals.pa),
        handPitches: intCell(plateDisciplineTotals.totalPitches ?? 0),
        chaseRateHand: handQualifies ? pctCell(plateDiscipline.chaseRate) : pctCell(null),
        movedOnRateHand: handQualifies ? pctCell(plateDiscipline.movedOnRate) : pctCell(null),
        overallZonePctHand: handQualifies ? pctCell(plateDiscipline.overallZonePct) : pctCell(null),
        qab: intCell(plateDisciplineTotals.qualityAbs ?? 0),
        qabPct: paQualifies ? pctCell(plateDiscipline.qualityAtBatPct) : pctCell(null),
        tmPitches: intCell(pitchEventGroup.length),
        swingPctTm: tmQualifies ? pctCell(pitchRates?.swingPct ?? null) : pctCell(null),
        missPctTm: tmQualifies ? pctCell(pitchRates?.missPct ?? null) : pctCell(null),
        contactPctTm: tmQualifies ? pctCell(pitchRates?.contactPct ?? null) : pctCell(null),
        chasePctTm: tmQualifies ? pctCell(pitchRates?.chasePct ?? null) : pctCell(null),
        inZoneWhiffPctTm: tmQualifies ? pctCell(pitchRates?.inZoneWhiffPct ?? null) : pctCell(null),
      },
    });
  }

  return rows;
}

// ---------------------------------------------------------------------------
// Exit Data (Trackman, season-wide true aggregation — not an average of
// per-session averages, so Max EV is a true max over every batted ball)
// ---------------------------------------------------------------------------

export const EXIT_DATA_COLUMNS: LeaderboardColumn[] = [
  { key: "battedBalls", label: "Batted Balls" },
  { key: "exitVelocityAvg", label: "Avg EV" },
  { key: "exitVelocity90th", label: "90th EV" },
  { key: "maxExitVelocity", label: "Max EV" },
  { key: "launchAngleAvg", label: "Avg LA" },
  { key: "hardHitPct", label: "Hard Hit %" },
  { key: "barrelPct", label: "Barrel %" },
];

export function buildExitDataLeaderboardRows(players: MinimalPlayer[], pitchEvents: PitchEvent[]): LeaderboardRow[] {
  const byPlayer = groupBy(pitchEvents.filter((e) => e.pitchCall !== null), (e) => e.playerId);
  const rows: LeaderboardRow[] = [];

  for (const group of byPlayer) {
    const player = players.find((p) => p.id === group[0].playerId);
    if (!player) continue;

    const battedBalls = group.filter((e) => e.pitchCall === "InPlay" && e.exitVelocity !== null);
    const qualifies = battedBalls.length >= MIN_BATTED_BALLS_FOR_EXIT_DATA;
    const seasonAgg = aggregateSession(
      group.map((e) => ({
        pitchCall: e.pitchCall!,
        plateSide: e.plateX,
        plateHeight: e.plateZ,
        exitVelocity: e.exitVelocity,
        launchAngle: e.launchAngle,
        batSpeed: null,
        attackAngle: null,
        horizontalAttackAngle: null,
      }))
    );
    const exitData = seasonAgg.exitData;

    rows.push({
      id: player.id,
      name: playerName(player),
      cells: {
        battedBalls: intCell(battedBalls.length),
        exitVelocityAvg: qualifies ? cell(exitData?.exitVelocityAvg ?? null, 1) : cell(null),
        exitVelocity90th: qualifies ? cell(exitData?.exitVelocity90th ?? null, 1) : cell(null),
        maxExitVelocity: qualifies ? cell(exitData?.maxExitVelocity ?? null, 1) : cell(null),
        launchAngleAvg: qualifies ? cell(exitData?.launchAngleAvg ?? null, 1) : cell(null),
        hardHitPct: qualifies ? pctCell(exitData?.hardHitPct ?? null) : pctCell(null),
        barrelPct: qualifies ? pctCell(exitData?.barrelPct ?? null) : pctCell(null),
      },
    });
  }

  return rows;
}

// ---------------------------------------------------------------------------
// Bat Tracking — Trackman never persists raw per-pitch batSpeed/attackAngle/
// horizontalAttackAngle (only pitchers' raw metrics got that migration), so
// this is an average of each session's own average, equally weighting every
// session rather than every swing. Less precise than the other two Trackman
// leaderboards; labeled accordingly rather than passed off as pitch-weighted.
// ---------------------------------------------------------------------------

export const BAT_TRACKING_COLUMNS: LeaderboardColumn[] = [
  { key: "sessions", label: "Sessions" },
  { key: "batSpeed", label: "Bat Speed" },
  { key: "batAttackAngle", label: "Attack Angle" },
  { key: "batImpactAngle", label: "Impact Angle" },
];

function avgOf(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export function buildBatTrackingLeaderboardRows(players: MinimalPlayer[], batTracking: HitterBatTracking[]): LeaderboardRow[] {
  const byPlayer = groupBy(batTracking, (r) => r.playerId);
  const rows: LeaderboardRow[] = [];

  for (const group of byPlayer) {
    const player = players.find((p) => p.id === group[0].playerId);
    if (!player) continue;

    const qualifies = group.length >= MIN_SESSIONS_FOR_BAT_TRACKING;
    const batSpeed = avgOf(group.filter((r) => r.batSpeed !== null).map((r) => r.batSpeed!));
    const batAttackAngle = avgOf(group.filter((r) => r.batAttackAngle !== null).map((r) => r.batAttackAngle!));
    const batImpactAngle = avgOf(group.filter((r) => r.batImpactAngle !== null).map((r) => r.batImpactAngle!));

    rows.push({
      id: player.id,
      name: playerName(player),
      cells: {
        sessions: intCell(group.length),
        batSpeed: qualifies ? cell(batSpeed, 1) : cell(null),
        batAttackAngle: qualifies ? cell(batAttackAngle, 1) : cell(null),
        batImpactAngle: qualifies ? cell(batImpactAngle, 1) : cell(null),
      },
    });
  }

  return rows;
}
