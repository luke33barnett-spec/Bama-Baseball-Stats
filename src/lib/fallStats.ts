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

export interface FallStatTotals extends FallStatCounts {
  r: number;
  rbi: number;
  sb: number;
  cs: number;
  po: number;
  ex: number;
  exOpp: number;
}

/** Sums one hitter's Fall Stat entries into season totals — shared by the profile page and the Leaderboards hitting tables so they can never drift apart. */
export function aggregateFallStatTotals(
  entries: {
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
    r: number;
    rbi: number;
    sb: number;
    cs: number;
    po: number;
    ex: number;
    exOpp: number;
  }[]
): FallStatTotals {
  return entries.reduce(
    (acc, e) => ({
      pa: acc.pa + e.pa,
      ab: acc.ab + e.ab,
      h: acc.h + e.h,
      doubles: acc.doubles + e.doubles,
      triples: acc.triples + e.triples,
      hr: acc.hr + e.hr,
      bb: acc.bb + e.bb,
      hbp: acc.hbp + e.hbp,
      sac: acc.sac + e.sac,
      so: acc.so + e.so,
      r: acc.r + e.r,
      rbi: acc.rbi + e.rbi,
      sb: acc.sb + e.sb,
      cs: acc.cs + e.cs,
      po: acc.po + e.po,
      ex: acc.ex + e.ex,
      exOpp: acc.exOpp + e.exOpp,
    }),
    { pa: 0, ab: 0, h: 0, doubles: 0, triples: 0, hr: 0, bb: 0, hbp: 0, sac: 0, so: 0, r: 0, rbi: 0, sb: 0, cs: 0, po: 0, ex: 0, exOpp: 0 }
  );
}

/** Sums one hitter's hand-tracked plate-discipline counts across entries — pa comes from aggregateFallStatTotals, same pattern computePlateDisciplineRates' caller already uses. */
export function aggregatePlateDisciplineTotals(
  entries: {
    pitchesOutOfZone: number | null;
    swingsOutOfZone: number | null;
    heartPitches: number | null;
    heartSwings: number | null;
    totalPitches: number | null;
    poorDecisions: number | null;
    qualityAbs: number | null;
  }[]
): Omit<PlateDisciplineCounts, "pa"> {
  return entries.reduce<{
    pitchesOutOfZone: number;
    swingsOutOfZone: number;
    heartPitches: number;
    heartSwings: number;
    totalPitches: number;
    poorDecisions: number;
    qualityAbs: number;
  }>(
    (acc, e) => ({
      pitchesOutOfZone: acc.pitchesOutOfZone + (e.pitchesOutOfZone ?? 0),
      swingsOutOfZone: acc.swingsOutOfZone + (e.swingsOutOfZone ?? 0),
      heartPitches: acc.heartPitches + (e.heartPitches ?? 0),
      heartSwings: acc.heartSwings + (e.heartSwings ?? 0),
      totalPitches: acc.totalPitches + (e.totalPitches ?? 0),
      poorDecisions: acc.poorDecisions + (e.poorDecisions ?? 0),
      qualityAbs: acc.qualityAbs + (e.qualityAbs ?? 0),
    }),
    { pitchesOutOfZone: 0, swingsOutOfZone: 0, heartPitches: 0, heartSwings: 0, totalPitches: 0, poorDecisions: 0, qualityAbs: 0 }
  );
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

/** chase rate = swings OOZ / pitches OOZ; moved-on % = heart swings / heart pitches; overall zone % = (total pitches - poor decisions) / total pitches, i.e. the good-decision rate; quality AB % = quality ABs / PA. */
export function computePlateDisciplineRates(c: PlateDisciplineCounts): PlateDisciplineRates {
  const goodDecisions =
    c.totalPitches !== null && c.poorDecisions !== null ? c.totalPitches - c.poorDecisions : null;
  return {
    chaseRate: safeDiv(c.swingsOutOfZone, c.pitchesOutOfZone),
    movedOnRate: safeDiv(c.heartSwings, c.heartPitches),
    overallZonePct: safeDiv(goodDecisions, c.totalPitches),
    qualityAtBatPct: safeDiv(c.qualityAbs, c.pa),
  };
}

/** Ex% = ex / exOpp, same "no guessed 0" treatment as the other rate stats. */
export function computeExPct(ex: number, exOpp: number): number | null {
  return safeDiv(ex, exOpp);
}
