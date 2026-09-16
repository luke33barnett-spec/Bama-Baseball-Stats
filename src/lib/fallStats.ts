export const BULK_FALL_STAT_FIELDS = [
  "pa",
  "ab",
  "r",
  "h",
  "doubles",
  "triples",
  "hr",
  "rbi",
  "so",
  "sb",
  "cs",
  "po",
  "hbp",
  "sac",
  "bb",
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
