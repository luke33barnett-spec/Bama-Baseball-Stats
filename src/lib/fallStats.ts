export const BULK_FALL_STAT_FIELDS = [
  "pa",
  "ab",
  "r",
  "h",
  "doubles",
  "triples",
  "hr",
  "rbi",
  "bb",
  "so",
  "sb",
  "cs",
  "po",
  "hbp",
  "sac",
  "ex",
  "exOpp",
] as const;

/** The raw hand-tracked plate-discipline counts — chaseRate/movedOnRate/overallZonePct/qualityAtBatPct are computed from these, not entered directly. */
export const BULK_PLATE_DISCIPLINE_FIELDS = [
  "pitchesOutOfZone",
  "swingsOutOfZone",
  "heartPitches",
  "heartSwings",
  "totalPitches",
  "poorDecisions",
  "qualityAbs",
] as const;

export interface FallStatCounts {
  pa: number;
  ab: number;
  h: number;
  doubles: number;
  triples: number;
  hr: number;
  bb: number;
  hbp: number;
  sac: number;
  so: number;
}

export interface FallStatRates {
  avg: number | null;
  obp: number | null;
  slg: number | null;
  ops: number | null;
  kPct: number | null;
  bbPct: number | null;
}

function round(n: number, digits = 3): number {
  const factor = 10 ** digits;
  return Math.round(n * factor) / factor;
}

/** Standard box-score formulas, matching what a coach's Fall Stats sheet computes by hand. */
export function computeRates(c: FallStatCounts): FallStatRates {
  const singles = c.h - c.doubles - c.triples - c.hr;
  const totalBases = singles + c.doubles * 2 + c.triples * 3 + c.hr * 4;

  const avg = c.ab > 0 ? round(c.h / c.ab) : null;
  const obpDenominator = c.ab + c.bb + c.hbp + c.sac;
  const obp = obpDenominator > 0 ? round((c.h + c.bb + c.hbp) / obpDenominator) : null;
  const slg = c.ab > 0 ? round(totalBases / c.ab) : null;
  const ops = obp !== null && slg !== null ? round(obp + slg) : null;
  const kPct = c.pa > 0 ? round(c.so / c.pa) : null;
  const bbPct = c.pa > 0 ? round(c.bb / c.pa) : null;

  return { avg, obp, slg, ops, kPct, bbPct };
}

/** null/zero-or-missing denominator -> null (never a guessed 0), matching computeRates' pattern. */
function safeDiv(numerator: number | null, denominator: number | null): number | null {
  if (denominator === null || denominator <= 0) return null;
  return round((numerator ?? 0) / denominator);
}

export interface PlateDisciplineCounts {
  pitchesOutOfZone: number | null;
  swingsOutOfZone: number | null;
  heartPitches: number | null;
  heartSwings: number | null;
  totalPitches: number | null;
  poorDecisions: number | null;
  qualityAbs: number | null;
  pa: number;
}

export interface PlateDisciplineRates {
  chaseRate: number | null;
  movedOnRate: number | null;
  overallZonePct: number | null;
  qualityAtBatPct: number | null;
}

/** chase rate = swings OOZ / pitches OOZ; moved-on % = heart swings / heart pitches; overall zone % = poor decisions / total pitches; quality AB % = quality ABs / PA. */
export function computePlateDisciplineRates(c: PlateDisciplineCounts): PlateDisciplineRates {
  return {
    chaseRate: safeDiv(c.swingsOutOfZone, c.pitchesOutOfZone),
    movedOnRate: safeDiv(c.heartSwings, c.heartPitches),
    overallZonePct: safeDiv(c.poorDecisions, c.totalPitches),
    qualityAtBatPct: safeDiv(c.qualityAbs, c.pa),
  };
}

/** Ex% = exOpp / ex, same "no guessed 0" treatment as the other rate stats. */
export function computeExPct(ex: number, exOpp: number): number | null {
  return safeDiv(exOpp, ex);
}
