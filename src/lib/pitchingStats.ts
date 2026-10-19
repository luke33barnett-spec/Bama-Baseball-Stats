/** The simple per-pitcher counting fields on the bulk-entry grid — App/IP/ER get their own columns since they're not plain zero-defaulted integer counts. */
export const BULK_PITCHING_COUNT_FIELDS = [
  "hits",
  "doublesAllowed",
  "triplesAllowed",
  "homeRunsAllowed",
  "strikeouts",
  "walks",
  "hitBatters",
] as const;

export interface PitchingRates {
  era: number | null;
  whip: number | null;
  baa: number | null;
  kbbPct: number | null;
  zonePct: number | null;
  chasePct: number | null;
  whiffPct: number | null;
}

function round(n: number, digits = 3): number {
  const factor = 10 ** digits;
  return Math.round(n * factor) / factor;
}

/** outs = whole innings * 3 + partial (0/1/2), the box-score "6.1 IP" convention. */
export function outsToInnings(outs: number): number {
  return Math.floor(outs / 3) + (outs % 3) / 10;
}

export function inningsToOuts(whole: number, partial: number): number {
  return whole * 3 + partial;
}

export interface PitchingRateInputs {
  outs: number;
  earnedRuns: number;
  walks: number;
  hits: number;
  strikeouts: number;
  hitBatters: number;
  sacrificesAllowed: number;
  battersFaced: number | null;
  pitches: number | null;
  pitchesInZone: number | null;
  pitchesOutOfZone: number | null;
  swings: number | null;
  swingsOutOfZone: number | null;
  whiffs: number | null;
}

/**
 * WHIP/ERA for a single manually-entered outing (add/edit form and bulk
 * entry) — not the season-aggregate computePitchingRates below. WHIP is
 * always derivable from IP/H/BB; ERA only if earnedRuns was actually given
 * (null, not 0, when the coach didn't enter it — no guessing).
 */
export interface PitchingTotals {
  outs: number;
  hits: number;
  doublesAllowed: number;
  triplesAllowed: number;
  runs: number;
  earnedRuns: number;
  walks: number;
  strikeouts: number;
  homeRunsAllowed: number;
  hitBatters: number;
  stolenBasesAllowed: number;
  caughtStealing: number;
}

/** Sums one pitcher's outings into season totals — the same reduce used by both the profile page and the Leaderboards pitching table, so they can never drift apart. */
export function aggregatePitchingTotals(
  entries: {
    outsRecorded: number;
    hits: number;
    doublesAllowed: number;
    triplesAllowed: number;
    runs: number;
    earnedRuns: number;
    walks: number;
    strikeouts: number;
    homeRunsAllowed: number;
    hitBatters: number;
    stolenBasesAllowed: number;
    caughtStealing: number;
  }[]
): PitchingTotals {
  return entries.reduce(
    (acc, e) => ({
      outs: acc.outs + e.outsRecorded,
      hits: acc.hits + e.hits,
      doublesAllowed: acc.doublesAllowed + e.doublesAllowed,
      triplesAllowed: acc.triplesAllowed + e.triplesAllowed,
      runs: acc.runs + e.runs,
      earnedRuns: acc.earnedRuns + e.earnedRuns,
      walks: acc.walks + e.walks,
      strikeouts: acc.strikeouts + e.strikeouts,
      homeRunsAllowed: acc.homeRunsAllowed + e.homeRunsAllowed,
      hitBatters: acc.hitBatters + e.hitBatters,
      stolenBasesAllowed: acc.stolenBasesAllowed + e.stolenBasesAllowed,
      caughtStealing: acc.caughtStealing + e.caughtStealing,
    }),
    {
      outs: 0,
      hits: 0,
      doublesAllowed: 0,
      triplesAllowed: 0,
      runs: 0,
      earnedRuns: 0,
      walks: 0,
      strikeouts: 0,
      homeRunsAllowed: 0,
      hitBatters: 0,
      stolenBasesAllowed: 0,
      caughtStealing: 0,
    }
  );
}

export function computeManualPitchingRates(
  outsRecorded: number,
  hits: number,
  walks: number,
  earnedRuns: number | null
): { whip: number | null; era: number | null } {
  const innings = outsRecorded / 3;
  return {
    whip: innings > 0 ? round((hits + walks) / innings, 2) : null,
    era: earnedRuns !== null && innings > 0 ? round((earnedRuns * 9) / innings, 2) : null,
  };
}

export function computePitchingRates(inputs: PitchingRateInputs): PitchingRates {
  const {
    outs,
    earnedRuns,
    walks,
    hits,
    strikeouts,
    hitBatters,
    sacrificesAllowed,
    battersFaced,
    pitches,
    pitchesInZone,
    pitchesOutOfZone,
    swings,
    swingsOutOfZone,
    whiffs,
  } = inputs;

  const inningsPitched = outs / 3;
  const atBatsAgainst = battersFaced !== null ? battersFaced - walks - hitBatters - sacrificesAllowed : null;

  return {
    era: outs > 0 ? round((earnedRuns * 9) / inningsPitched, 2) : null,
    whip: outs > 0 ? round((walks + hits) / inningsPitched, 2) : null,
    baa: atBatsAgainst && atBatsAgainst > 0 ? round(hits / atBatsAgainst) : null,
    kbbPct: battersFaced ? round((strikeouts - walks) / battersFaced) : null,
    zonePct: pitches && pitchesInZone !== null ? round(pitchesInZone / pitches) : null,
    chasePct: pitchesOutOfZone ? round((swingsOutOfZone ?? 0) / pitchesOutOfZone) : null,
    whiffPct: swings ? round((whiffs ?? 0) / swings) : null,
  };
}
